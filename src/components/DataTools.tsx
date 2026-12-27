"use client";

import {
  useEffect,
  useState,
  useRef,
  useCallback,
  type FormEvent,
  type RefObject,
} from "react";
import { backupSchema, parseBackup, scoped, type Backup } from "@/lib/storage";
import {
  request,
  sync,
  baseKey,
  Conflict,
  merge,
  equal,
  type Account,
  type Confirmed,
} from "@/lib/sync";
import { APP_VERSION, todayKey } from "@/lib/workout-utils";
import { downloadJson } from "@/lib/download";
import ui from "./Records.module.css";

interface Props {
  account?: Account;
  panel: RefObject<HTMLDetailsElement | null>;
  onSignedOut?: () => void;
  reportIssue: (message: string) => void;
  data: Backup;
  applySync: (data: Backup, manual: boolean) => void;
  restore: (data: Backup) => void;
  warning: string;
}

export default function DataTools({
  account,
  panel,
  onSignedOut,
  reportIssue,
  data,
  restore,
  applySync,
  warning,
}: Props) {
  const file = useRef<HTMLInputElement>(null);
  const latest = useRef(data);
  latest.current = data;
  const alive = useRef(false);
  const pending = useRef(false);
  const confirmed = useRef<Confirmed | undefined>(undefined);
  const lastAttempt = useRef<Backup | null>(null);
  const paused = useRef(false);
  const [message, say] = useState("");
  const [issue, setIssue] = useState("");
  const [busy, setBusy] = useState(false);
  const [passwordForm, setPasswordForm] = useState(false);
  const [synced, setSynced] = useState<Backup | null>(null);

  useEffect(() => reportIssue(issue), [reportIssue, issue]);

  async function read(selectedFile: File) {
    try {
      if (selectedFile.size > 10 * 1024 * 1024) {
        say("请选择 10 MB 以内的备份文件。");
        return;
      }
      const parsed = parseBackup(JSON.parse(await selectedFile.text()), data);
      if (latest.current !== data || pending.current) {
        say("记录刚有变动，请重新选择文件。");
        return;
      }
      if (!window.confirm("恢复会替换相应记录，并同步到其他设备。继续吗？"))
        return;
      try {
        restore(parsed);
        paused.current = false;
        say("备份已恢复。");
      } catch {
        say("无法写入，请检查浏览器可用空间。");
      }
    } catch {
      say("这个文件读不了，原记录没动。");
    }
  }

  const synchronize = useCallback(
    async (manual: boolean, leaving = false) => {
      if (!account || warning || pending.current || (!manual && paused.current))
        return;
      const start = latest.current;
      lastAttempt.current = start;
      pending.current = true;
      setBusy(true);
      if (manual) say("");
      try {
        const run = (prior?: Confirmed) =>
          sync(
            account.owner,
            backupSchema.parse(start),
            () => alive.current && latest.current === start,
            manual,
            prior,
          );
        // 两端恰好一起保存时，重读一次新版本。真实的内容冲突仍需人工选择。
        const result = await run(leaving ? confirmed.current : undefined).catch(
          (e) => {
            if (
              !manual &&
              e instanceof Error &&
              e.message === "409" &&
              alive.current &&
              latest.current === start
            )
              return run();
            throw e;
          },
        );
        if (!alive.current) return;
        if (!result) {
          lastAttempt.current = null;
          return;
        }
        const next = result.data;
        const current = latest.current;
        const updated = current === start ? next : merge(start, current, next);
        applySync(updated, manual);
        const baseline = scoped(baseKey, account.owner);
        const raw = JSON.stringify(next);
        if (localStorage.getItem(baseline) !== raw)
          localStorage.setItem(baseline, raw);
        confirmed.current = result;
        if (equal(updated, next)) {
          const version = equal(updated, current) ? current : updated;
          lastAttempt.current = version;
          setSynced(version);
        }
        paused.current = false;
        setIssue("");
      } catch (e) {
        if (!alive.current) return;
        const code = e instanceof Error ? e.message : "";
        if (e instanceof Conflict || code === "409") {
          paused.current = true;
          setIssue("云端有新改动，请在「器械 → 账号与备份」里同步。");
        } else if (code === "401") {
          onSignedOut?.();
        } else if (code === "413") {
          setIssue("记录较多，请先导出备份。");
        } else {
          setIssue("已保存在本机，联网后同步。");
        }
      } finally {
        pending.current = false;
        if (alive.current) setBusy(false);
      }
    },
    [account, warning, applySync, onSignedOut],
  );

  useEffect(() => {
    alive.current = true;
    let active = true;
    if (account) {
      const refresh = () => {
        if (document.visibilityState !== "hidden") void synchronize(false);
      };
      const flush = () => {
        if (latest.current !== lastAttempt.current)
          void synchronize(false, true);
      };
      const visible = () =>
        document.visibilityState === "hidden" ? flush() : refresh();
      void Promise.resolve().then(() => {
        if (active) void synchronize(false);
      });
      const timer = window.setInterval(refresh, 30000);
      window.addEventListener("online", refresh);
      window.addEventListener("focus", refresh);
      window.addEventListener("pagehide", flush);
      document.addEventListener("visibilitychange", visible);
      return () => {
        active = false;
        alive.current = false;
        window.clearInterval(timer);
        window.removeEventListener("online", refresh);
        window.removeEventListener("focus", refresh);
        window.removeEventListener("pagehide", flush);
        document.removeEventListener("visibilitychange", visible);
      };
    }
    return () => {
      alive.current = false;
    };
  }, [account, synchronize]);

  useEffect(() => {
    if (
      !account ||
      busy ||
      warning ||
      paused.current ||
      data === lastAttempt.current
    )
      return;
    const timer = window.setTimeout(() => void synchronize(false), 1500);
    return () => window.clearTimeout(timer);
  }, [account, data, busy, warning, synchronize]);

  async function logout() {
    if (pending.current) return;
    if (latest.current !== synced) await synchronize(false);
    if (!alive.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await request("logout");
      onSignedOut?.();
    } catch {
      say("暂时无法退出，请检查网络后重试。");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!account || pending.current) return;
    const form = new FormData(event.currentTarget);
    const current = String(form.get("current"));
    const password = String(form.get("password"));
    if (current === password) {
      say("新密码需要和原密码不同。");
      return;
    }
    pending.current = true;
    setBusy(true);
    say("");
    try {
      await request("password", { owner: account.owner, current, password });
      say("密码已修改。");
      setPasswordForm(false);
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      if (code === "401") onSignedOut?.();
      else
        say(
          code === "403"
            ? "请检查原密码。"
            : code === "400"
              ? "请换一个新密码。"
              : "请稍后重试。",
        );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <div className={ui.cloud}>
      <details ref={panel} className={ui.block}>
        <summary>{account ? "账号与备份" : "备份"}</summary>
        {account && (
          <>
            <div className={ui.row}>
              <span>{account.name}</span>
              <small>
                {warning || issue
                  ? "待同步"
                  : synced === data
                    ? "已同步"
                    : "同步中…"}
              </small>
              <button
                type="button"
                disabled={busy || !!warning}
                onClick={() => void synchronize(true)}
              >
                一键同步
              </button>
            </div>
            <div className={ui.row}>
              <button
                type="button"
                disabled={busy}
                aria-expanded={passwordForm}
                onClick={() => {
                  setPasswordForm(!passwordForm);
                  say("");
                }}
              >
                {passwordForm ? "取消修改" : "修改密码"}
              </button>
              <button
                type="button"
                className={ui.ghost}
                disabled={busy}
                onClick={() => void logout()}
              >
                退出登录
              </button>
            </div>
            {passwordForm && (
              <form className={ui.passwordForm} onSubmit={changePassword}>
                <input
                  type="text"
                  name="username"
                  autoComplete="username"
                  value={account.name}
                  hidden
                  readOnly
                />
                <input
                  type="password"
                  name="current"
                  autoComplete="current-password"
                  required
                  placeholder="原密码"
                  aria-label="原密码"
                  maxLength={512}
                />
                <input
                  type="password"
                  name="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  placeholder="新密码（至少 8 位）"
                  aria-label="新密码"
                  maxLength={128}
                />
                <button type="submit" disabled={busy}>
                  保存密码
                </button>
              </form>
            )}
          </>
        )}
        <div className={ui.row}>
          <button
            type="button"
            onClick={() =>
              downloadJson("fitness-" + todayKey() + ".json", data)
            }
          >
            导出备份
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => file.current?.click()}
          >
            恢复备份
          </button>
          {account && (
            <small id="versionBadge" className={ui.version}>
              v{APP_VERSION}
            </small>
          )}
          <input
            ref={file}
            hidden
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              const selected = e.target.files?.[0];
              if (selected) void read(selected);
              e.target.value = "";
            }}
          />
        </div>
        {message && (
          <p className={ui.status} role="status">
            {message}
          </p>
        )}
      </details>
      {(warning || issue) && (
        <p className={ui.status} role="status">
          {warning || issue}
        </p>
      )}
    </div>
  );
}
