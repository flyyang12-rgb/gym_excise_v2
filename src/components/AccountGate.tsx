"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  activeAccountKey,
  hasUnclaimedData,
  prepareAccount,
  request,
  type Account,
} from "@/lib/sync";
import FitnessApp from "./FitnessApp";
import styles from "./AccountGate.module.css";

function Mark() {
  return (
    <svg
      className={styles.mark}
      viewBox="0 0 114 86"
      fill="none"
      stroke="var(--ink)"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="56" cy="43" r="39" fill="var(--hero-bg)" stroke="none" />
      <g transform="rotate(-23 56 43)">
        <rect x="9" y="39" width="94" height="9" rx="3" fill="var(--surface)" />
        <g fill="var(--accent-solid)">
          <rect x="24" y="19" width="13" height="49" rx="5" />
          <rect x="75" y="19" width="13" height="49" rx="5" />
        </g>
        <g fill="var(--accent-soft)">
          <rect x="15" y="27" width="9" height="33" rx="4" />
          <rect x="88" y="27" width="9" height="33" rx="4" />
        </g>
        <path d="M29 26v8m51-8v8" stroke="var(--on-accent)" strokeWidth="2" />
      </g>
      <path d="M22 11v12m-6-6h12m67 45v8m-4-4h8" stroke="var(--accent-deep)" />
    </svg>
  );
}

export default function AccountGate() {
  const [account, setAccount] = useState<Account | null>(null);
  const [checking, setChecking] = useState(true);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [legacy, setLegacy] = useState(false);
  const [show, setShow] = useState(false);

  const open = useCallback((user: Account, importLocal = false) => {
    try {
      prepareAccount(user.owner, importLocal);
    } catch {
      // 存储被浏览器禁用时由记录页提示，不能把身份判断交给本机缓存。
    }
    setAccount(user);
    setError("");
    setShow(false);
  }, []);

  const signedOut = useCallback(() => {
    setAccount(null);
    setError("");
    setShow(false);
    setLegacy(hasUnclaimedData());
    try {
      if (localStorage.getItem(activeAccountKey) === account?.owner)
        localStorage.removeItem(activeAccountKey);
    } catch {
      /* 会话已在服务端退出 */
    }
  }, [account]);

  useEffect(() => {
    let active = true;
    setChecking(true);
    setLegacy(hasUnclaimedData());
    void Promise.resolve().then(async () => {
      if (!active) return;
      try {
        const user = await request("status");
        if (!active) return;
        if (user.owner) open(user);
        else setAccount(null);
        setError("");
      } catch {
        if (active) setError("暂时连不上，请稍后重试。");
      } finally {
        if (active) setChecking(false);
      }
    });
    return () => {
      active = false;
    };
  }, [retry, open]);

  useEffect(() => {
    const recheck = () => {
      setAccount(null);
      setChecking(true);
      setRetry((n) => n + 1);
    };
    const changed = (e: StorageEvent) => {
      if (
        e.key === null ||
        (e.key === activeAccountKey && e.newValue !== (account?.owner ?? null))
      )
        recheck();
    };
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) recheck();
    };
    window.addEventListener("storage", changed);
    window.addEventListener("pageshow", restored);
    return () => {
      window.removeEventListener("storage", changed);
      window.removeEventListener("pageshow", restored);
    };
  }, [account]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || checking) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const user = await request("login", {
        email: String(form.get("account")).trim(),
        password: String(form.get("password")),
      });
      if (!user?.owner) throw new Error("401");
      open(user, form.has("importLocal"));
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setError(
        code === "429"
          ? "请稍后再试。"
          : code === "401" || code === "400"
            ? "请检查账号和密码。"
            : "暂时连不上，请稍后重试。",
      );
    } finally {
      setBusy(false);
    }
  }

  if (account && !checking)
    return (
      <FitnessApp
        key={account.owner}
        account={account}
        onSignedOut={signedOut}
      />
    );

  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <Mark />
        <h1>健身小助手</h1>
        {checking ? (
          <div aria-label="正在打开" role="status" className={styles.wait} />
        ) : (
          <form onSubmit={login} aria-label="登录">
            <label htmlFor="account">账号</label>
            <input
              id="account"
              name="account"
              required
              maxLength={254}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              readOnly={busy}
            />
            <label htmlFor="password">密码</label>
            <div className={styles.password}>
              <input
                id="password"
                name="password"
                type={show ? "text" : "password"}
                required
                autoComplete="current-password"
                maxLength={512}
                readOnly={busy}
              />
              <button
                type="button"
                aria-label={show ? "隐藏密码" : "显示密码"}
                aria-pressed={show}
                onClick={() => setShow(!show)}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                  {!show && <path d="m4 4 16 16" />}
                </svg>
              </button>
            </div>
            {legacy && (
              <label className={styles.legacy}>
                <input type="checkbox" name="importLocal" />
                同步这台设备的旧记录
              </label>
            )}
            {error && <p role="alert">{error}</p>}
            <button type="submit" className={styles.login} disabled={busy}>
              {busy ? "登录中…" : "登录"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
