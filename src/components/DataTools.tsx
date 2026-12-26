"use client";

import { useState, useRef } from "react";
import { backupSchema, parseBackup, type Backup } from "@/lib/storage";
import { request, sync, ownerKey, baseKey, Conflict } from "@/lib/sync";
import { todayKey } from "@/lib/workout-utils";
import ui from "./Records.module.css";

const supabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

interface Props {
  data: Backup;
  restore: (data: Backup) => void;
  warning: string;
}

export default function DataTools({ data, restore, warning }: Props) {
  const file = useRef<HTMLInputElement>(null);
  const latest = useRef(data);
  latest.current = data;
  const [message, say] = useState("");
  const [account, setAccount] = useState<{
    owner: string;
    email: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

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

  async function run(action: string, credentials?: Record<string, string>) {
    setBusy(true);
    say("");
    try {
      if (action === "sync" && account) {
        const next = await sync(
          account.owner,
          backupSchema.parse(data),
          () => latest.current === data,
        );
        restore(next);
        localStorage.setItem(baseKey, JSON.stringify(next));
        say("本机与云端记录已合并。");
      } else if (action === "logout") {
        await request("logout");
        setAccount(null);
        localStorage.removeItem(ownerKey);
        localStorage.removeItem(baseKey);
        say("已退出云同步，本机记录仍保留。");
      } else {
        const result = await request(action, credentials);
        setAccount(result.owner ? result : null);
        if (result.owner) say("已登录，点“一键同步”才会上传本机记录。");
      }
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      say(
        e instanceof Conflict || code === "409"
          ? "同步已暂停，记录有变动，请稍后重试。"
          : code === "owner"
            ? "这台设备曾同步过另一账号，请先退出原账号再试。"
            : code === "401"
              ? "请检查邮箱和密码，或重新登录。"
              : code === "413"
                ? "记录较多，请先导出备份。"
                : "云同步暂不可用，可继续在本机记录。",
      );
    } finally {
      setBusy(false);
    }
  }

  const statusText = warning || (busy ? "正在连接…" : message);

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
        <details
          className={ui.block}
          onToggle={(e) => {
            if (e.currentTarget.open) void run("status");
          }}
        >
          <summary>云同步（可选）</summary>
          {account ? (
            <div className={ui.row}>
              <span>{account.email}</span>
              <button
                type="button"
                className={ui.primary}
                disabled={busy || !!warning}
                onClick={() => run("sync")}
              >
                一键同步
              </button>
              <button
                type="button"
                className={ui.ghost}
                disabled={busy}
                onClick={() => run("logout")}
              >
                退出登录
              </button>
            </div>
          ) : (
            <form
              className={ui.row}
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                e.currentTarget.reset();
                void run("login", {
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
                placeholder="密码"
                aria-label="密码"
                autoComplete="current-password"
              />
              <button type="submit" className={ui.primary} disabled={busy}>
                登录
              </button>
            </form>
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
