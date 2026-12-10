"use client";

import { useState } from "react";
import { isStrongPassword } from "@/app/lib/password";
import { BUTTON, BUTTON_GHOST, Card, Field, Notice, sendAccountAction, type Account, type Result } from "./ui";

const RULES: [string, (p: string) => boolean][] = [
  ["8 characters or more", (p) => p.length >= 8],
  ["An uppercase letter",  (p) => /[A-Z]/.test(p)],
  ["A lowercase letter",   (p) => /[a-z]/.test(p)],
  ["A number",             (p) => /[0-9]/.test(p)],
  ["A symbol",             (p) => /[^A-Za-z0-9]/.test(p)],
];

export default function SecuritySection({ username, account, onSessionsCleared }: {
  username: string; account: Account | null; onSessionsCleared: () => void;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState("");
  const [passwordResult, setPasswordResult] = useState<Result>(null);
  const [sessionResult, setSessionResult] = useState<Result>(null);

  const ready = current.length > 0 && isStrongPassword(next) && next === repeat;
  const type = show ? "text" : "password";

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setBusy("password");
    setPasswordResult(null);
    const res = await sendAccountAction({ action: "password", currentPassword: current, newPassword: next });
    setBusy("");
    setPasswordResult({ ok: res.ok, text: res.ok ? "Password changed. Your other devices were logged out." : res.error! });
    if (res.ok) {
      setCurrent(""); setNext(""); setRepeat("");
      onSessionsCleared();
    }
  }

  async function logoutOthers() {
    setBusy("sessions");
    const res = await sendAccountAction({ action: "logout-others" });
    setBusy("");
    setSessionResult({ ok: res.ok, text: res.ok ? "Logged out everywhere else." : res.error! });
    if (res.ok) onSessionsCleared();
  }

  return (
    <div className="space-y-5">
      <form onSubmit={changePassword}>
        <Card
          title="Password"
          description="Changing it logs out your other devices."
          footer={
            <>
              <a href="/forgot-password" className="text-xs text-zinc-500 hover:text-zinc-300">Forgot your password?</a>
              <button type="submit" disabled={!ready || busy === "password"} className={BUTTON}>
                {busy === "password" ? "Saving…" : "Change password"}
              </button>
            </>
          }
        >
          <Notice result={passwordResult} />
          <input type="text" autoComplete="username" value={username} readOnly hidden />
          <div className="space-y-4">
            <Field label="Current password" type={type} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
            <Field label="New password" type={type} autoComplete="new-password" maxLength={72} value={next} onChange={(e) => setNext(e.target.value)} />
            <ul className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
              {RULES.map(([label, test]) => (
                <li key={label} className={test(next) ? "text-emerald-500" : "text-zinc-500"}>
                  <span aria-hidden className="inline-block w-4">{test(next) ? "✓" : "•"}</span>{label}
                </li>
              ))}
            </ul>
            <Field label="Repeat new password" type={type} autoComplete="new-password" maxLength={72} value={repeat} onChange={(e) => setRepeat(e.target.value)} />
            {repeat && repeat !== next && <p className="text-xs text-red-500">The passwords do not match yet.</p>}
            <label className="flex w-fit cursor-pointer items-center gap-2 text-xs text-zinc-400">
              <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="accent-indigo-600" />
              Show passwords
            </label>
          </div>
        </Card>
      </form>

      <Card title="Devices" description="Other browsers and phones that are still logged in to your account.">
        <Notice result={sessionResult} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-zinc-200">
            {!account ? "…"
              : account.otherSessions === 0 ? "Only this device is logged in."
              : `${account.otherSessions} other active ${account.otherSessions === 1 ? "login" : "logins"}.`}
          </span>
          <button type="button" onClick={logoutOthers} disabled={busy === "sessions" || !account?.otherSessions} className={BUTTON_GHOST}>
            Log out other devices
          </button>
        </div>
      </Card>
    </div>
  );
}
