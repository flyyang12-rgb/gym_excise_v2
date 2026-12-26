"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { backupSchema, parseBackup, type Backup } from "@/lib/storage";
import {
  request,
  sync,
  ownerKey,
  lastOwnerKey,
  baseKey,
  Conflict,
  merge,
  equal,
} from "@/lib/sync";
import { todayKey } from "@/lib/workout-utils";
import ui from "./Records.module.css";

interface Props {
  data: Backup;
  applySync: (data: Backup, manual: boolean) => void;
  restore: (data: Backup) => void;
  warning: string;
}

export default function DataTools({
  data,
  restore,
  applySync,
  warning,
}: Props) {
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
  const file = useRef<HTMLInputElement>(null);
  const latest = useRef(data);
  latest.current = data;
  const [message, say] = useState("");
  const [account, setAccount] = useState<{
    owner: string;
    email: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [signup, setSignup] = useState(false);
  const [paused, setPaused] = useState(false);

  const lastAttempt = useRef<Backup | null>(null);
  const [checking, setChecking] = useState(supabaseConfigured);

  useEffect(() => {
    if (!supabaseConfigured) return;
    let active = true;
    const online = () => {
      lastAttempt.current = null;
      setChecking(true);
    };
    window.addEventListener("online", online);
    // 首次挂载只读会话，折叠面板无需展开。
    if (checking) {
      Promise.resolve()
        .then(() => (active ? request("status") : null))
        .then((result) => {
          if (active) setAccount(result.owner ? result : null);
        })
        .catch(() => {
          if (active) say("已保存在本机，联网后同步");
        })
        .finally(() => {
          if (active) setChecking(false);
        });
    }
    return () => {
      active = false;
      window.removeEventListener("online", online);
    };
  }, [checking, supabaseConfigured]);

  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "fitness-" + todayKey() + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function read(selectedFile: File) {
    try {
      if (selectedFile.size > 10 * 1024 * 1024) {
        say("请选择 10 MB 以内的备份文件。");
        return;
      }
      const parsed = parseBackup(JSON.parse(await selectedFile.text()), data);
      if (latest.current !== data) {
        say("记录刚刚有变动，请重新选择文件。");
        return;
      }
      if (!confirm("恢复会替换这台设备上的对应记录，建议先导出备份。继续吗？"))
        return;
      try {
        restore(parsed);
        say("备份已恢复。");
      } catch {
        say("无法写入，请检查浏览器可用空间。");
      }
    } catch {
      say("这个文件读不了，原记录没动。");
    }
  }

  const synchronize = useCallback(
    async (manual: boolean) => {
      if (!account || warning) return;
      const start = latest.current;
      lastAttempt.current = start;
      setBusy(true);
      try {
        const next = await sync(
          account.owner,
          backupSchema.parse(start),
          () => latest.current === start,
          manual,
        );
        if (!next) return;
        const current = latest.current;
        // 写入请求发出后用户仍可操作。只把该次已确认的版本记为基线。
        const updated = current === start ? next : merge(start, current, next);
        applySync(updated, manual);
        localStorage.setItem(ownerKey, account.owner);
        localStorage.removeItem(lastOwnerKey);
        localStorage.setItem(baseKey, JSON.stringify(next));
        if (equal(updated, next))
          lastAttempt.current = equal(updated, current) ? current : updated;
        setPaused(false);
        say(manual ? "本机与云端记录已合并。" : "");
      } catch (e) {
        const code = e instanceof Error ? e.message : "";
        if (e instanceof Conflict || code === "409") {
          setPaused(true);
          say("云端有新改动，点‘一键同步’合并");
        } else if (code === "401") {
          setAccount(null);
          say("请重新登录，记录已保存在本机。");
        } else if (code === "owner") {
          setPaused(true);
          say("本机保留了另一账号的记录，点‘一键同步’确认是否合并。");
        } else if (code === "413") {
          say("记录较多，请先导出备份。");
        } else {
          say("已保存在本机，联网后同步");
        }
      } finally {
        setBusy(false);
      }
    },
    [account, warning, applySync],
  );

  useEffect(() => {
    if (
      !account ||
      checking ||
      busy ||
      warning ||
      paused ||
      data === lastAttempt.current
    )
      return;
    const timer = window.setTimeout(() => void synchronize(false), 1500);
    return () => window.clearTimeout(timer);
  }, [account, checking, data, busy, warning, paused, synchronize]);

  async function run(
    action: "login" | "signup" | "logout",
    credentials?: Record<string, string>,
  ) {
    setBusy(true);
    say("");
    try {
      const result = await request(action, credentials);
      lastAttempt.current = null;
      setPaused(false);
      setAccount(result.owner ? result : null);
      if (action === "logout") {
        const owner = localStorage.getItem(ownerKey);
        if (owner) localStorage.setItem(lastOwnerKey, owner);
        localStorage.removeItem(ownerKey);
        say("已退出云同步，本机记录仍保留。");
      } else if (result.needsConfirmation) {
        setSignup(false);
        say("请到邮箱确认后再登录。");
      } else if (result.owner) say("已登录，将自动同步本机记录。");
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      say(
        code === "429"
          ? "请稍后再试。"
          : code === "401" || code === "400"
            ? "请检查邮箱和密码。"
            : "云同步暂不可用，可继续在本机记录。",
      );
    } finally {
      setBusy(false);
    }
  }

  const statusText = warning || message;

  return (
    <div className={ui.cloud}>
      <div className={ui.row}>
        <button type="button" onClick={download}>
          导出备份
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => file.current?.click()}
        >
          恢复备份
        </button>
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

      {supabaseConfigured && (
        <details className={ui.block}>
          <summary>云同步（可选）</summary>
          {account ? (
            <div className={ui.row}>
              <span>{account.email}</span>
              <button
                type="button"
                className={ui.primary}
                disabled={busy || checking || !!warning}
                onClick={() => void synchronize(true)}
              >
                一键同步
              </button>
              <button
                type="button"
                className={ui.ghost}
                disabled={busy || checking}
                onClick={() => run("logout")}
              >
                退出登录
              </button>
            </div>
          ) : (
            <>
              <small>登录后自动合并本机与云端记录。</small>
              <form
                className={ui.row}
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = new FormData(e.currentTarget);
                  e.currentTarget.reset();
                  void run(signup ? "signup" : "login", {
                    email: String(form.get("email")),
                    password: String(form.get("password")),
                  });
                }}
              >
                <input
                  required
                  name="email"
                  type="email"
                  placeholder="邮箱"
                  aria-label="邮箱"
                  autoComplete="username"
                />
                <input
                  required
                  name="password"
                  type="password"
                  aria-label="密码"
                  minLength={signup ? 6 : 1}
                  placeholder={signup ? "密码（至少 6 位）" : "密码"}
                  autoComplete={signup ? "new-password" : "current-password"}
                />
                <button
                  type="submit"
                  className={ui.primary}
                  disabled={busy || checking}
                >
                  {signup ? "注册" : "登录"}
                </button>
                <button
                  type="button"
                  className={ui.ghost}
                  disabled={busy}
                  onClick={() => {
                    setSignup(!signup);
                    say("");
                  }}
                >
                  {signup ? "登录" : "注册"}
                </button>
              </form>
            </>
          )}
        </details>
      )}

      {statusText ? (
        <p className={ui.status} role="status">
          {statusText}
        </p>
      ) : null}
    </div>
  );
}
