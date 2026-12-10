"use client";

import { useEffect, useState } from "react";
import { isStrongPassword, PASSWORD_RULE } from "@/app/lib/password";

type Account = { email: string; createdAt: string; otherSessions: number };
type Result = { ok: boolean; text: string } | null;

const CARD = "rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6";
const INPUT =
  "w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none transition-colors " +
  "placeholder:text-zinc-600 focus:border-indigo-700/60 focus:ring-1 focus:ring-indigo-700/20";
const BUTTON =
  "rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 " +
  "disabled:cursor-not-allowed disabled:opacity-40";

async function send(body: object): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/users/me/account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { ok: true } : { ok: false, error: data.error || "Something went wrong." };
  } catch {
    return { ok: false, error: "Could not reach the server." };
  }
}

function Notice({ result }: { result: Result }) {
  if (!result) return null;
  return (
    <div role="status" className={`rounded-xl border px-4 py-2.5 text-sm ${
      result.ok ? "border-emerald-800 bg-emerald-950/40 text-emerald-300" : "border-red-800 bg-red-950/40 text-red-300"
    }`}>
      {result.ok ? "✓ " : "✗ "}{result.text}
    </div>
  );
}

function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-zinc-200">{label}</span>
      <input {...props} className={INPUT} />
    </label>
  );
}

export default function AccountSettings({ username }: { username: string }) {
  const [account, setAccount] = useState<Account | null>(null);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [show, setShow] = useState(false);
  const [passwordResult, setPasswordResult] = useState<Result>(null);

  const [email, setEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailResult, setEmailResult] = useState<Result>(null);

  const [sessionResult, setSessionResult] = useState<Result>(null);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    fetch("/api/users/me/account", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setAccount)
      .catch(() => {});
  }, []);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!isStrongPassword(next)) return setPasswordResult({ ok: false, text: `New password needs ${PASSWORD_RULE}` });
    if (next !== repeat) return setPasswordResult({ ok: false, text: "The two new passwords do not match." });
    setBusy("password");
    setPasswordResult(null);
    const res = await send({ action: "password", currentPassword: current, newPassword: next });
    setBusy("");
    setPasswordResult({ ok: res.ok, text: res.ok ? "Password changed. Your other devices were logged out." : res.error! });
    if (res.ok) {
      setCurrent(""); setNext(""); setRepeat("");
      setAccount((a) => (a ? { ...a, otherSessions: 0 } : a));
    }
  }

  async function changeEmail(e: React.FormEvent) {
    e.preventDefault();
    setBusy("email");
    setEmailResult(null);
    const res = await send({ action: "email", currentPassword: emailPassword, email });
    setBusy("");
    setEmailResult({ ok: res.ok, text: res.ok ? "Email updated." : res.error! });
    if (res.ok) {
      setAccount((a) => (a ? { ...a, email: email.trim().toLowerCase() } : a));
      setEmail(""); setEmailPassword("");
    }
  }

  async function logoutOthers() {
    setBusy("sessions");
    const res = await send({ action: "logout-others" });
    setBusy("");
    setSessionResult({ ok: res.ok, text: res.ok ? "Logged out everywhere else." : res.error! });
    if (res.ok) setAccount((a) => (a ? { ...a, otherSessions: 0 } : a));
  }

  const type = show ? "text" : "password";

  return (
    <div className="space-y-5">
      <form onSubmit={changePassword} className={`${CARD} space-y-4`}>
        <div>
          <h2 className="text-base font-semibold">Password</h2>
          <p className="mt-0.5 text-xs text-zinc-500">{PASSWORD_RULE}</p>
        </div>
        <Notice result={passwordResult} />
        <input type="text" autoComplete="username" value={username} readOnly hidden />
        <Field label="Current password" type={type} autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
        <Field label="New password" type={type} autoComplete="new-password" required maxLength={72} value={next} onChange={(e) => setNext(e.target.value)} />
        <Field label="Repeat new password" type={type} autoComplete="new-password" required maxLength={72} value={repeat} onChange={(e) => setRepeat(e.target.value)} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="submit" disabled={busy === "password"} className={BUTTON}>
            {busy === "password" ? "Saving…" : "Change password"}
          </button>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-400">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="accent-indigo-600" />
            Show passwords
          </label>
        </div>
        <a href="/forgot-password" className="block text-xs text-zinc-500 hover:text-zinc-300">Forgot your current password?</a>
      </form>

      <form onSubmit={changeEmail} className={`${CARD} space-y-4`}>
        <div>
          <h2 className="text-base font-semibold">Email</h2>
          <p className="mt-0.5 break-all text-xs text-zinc-500">
            Current: <span className="text-zinc-300">{account?.email ?? "…"}</span>
          </p>
        </div>
        <Notice result={emailResult} />
        <Field label="New email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Current password" type="password" autoComplete="current-password" required value={emailPassword} onChange={(e) => setEmailPassword(e.target.value)} />
        <button type="submit" disabled={busy === "email"} className={BUTTON}>
          {busy === "email" ? "Saving…" : "Change email"}
        </button>
      </form>

      <div className={`${CARD} space-y-3`}>
        <div>
          <h2 className="text-base font-semibold">Devices</h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            {!account ? "…"
              : account.otherSessions === 0 ? "You are only logged in here."
              : `You have ${account.otherSessions} other active ${account.otherSessions === 1 ? "login" : "logins"}.`}
          </p>
        </div>
        <Notice result={sessionResult} />
        <button type="button" onClick={logoutOthers} disabled={busy === "sessions" || !account?.otherSessions}
          className="rounded-xl border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-zinc-200 transition-colors hover:border-zinc-500 disabled:cursor-not-allowed disabled:opacity-40">
          Log out other devices
        </button>
      </div>

      <div className={`${CARD} space-y-1 text-xs text-zinc-500`}>
        <h2 className="text-base font-semibold text-zinc-100">Your account</h2>
        <p>Username: <span className="text-zinc-300">@{username}</span></p>
        {account && <p>Member since {new Date(account.createdAt).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</p>}
        <p>
          To change your username or close your account, <a href="/contact" className="text-indigo-400 hover:text-indigo-300">contact us</a>.
        </p>
      </div>
    </div>
  );
}
