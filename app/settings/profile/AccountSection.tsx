"use client";

import { useState } from "react";
import { BUTTON, BUTTON_GHOST, Card, Field, Notice, sendAccountAction, type Account, type Result } from "./ui";

function Row({ label, value, action }: { label: string; value: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <div className="text-xs font-medium uppercase tracking-wider text-zinc-500">{label}</div>
        <div className="mt-0.5 break-all text-sm text-zinc-100">{value}</div>
      </div>
      {action}
    </div>
  );
}

export default function AccountSection({ username, account, onEmail }: {
  username: string; account: Account | null; onEmail: (email: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);

  async function changeEmail(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    const res = await sendAccountAction({ action: "email", currentPassword: password, email });
    setBusy(false);
    setResult({ ok: res.ok, text: res.ok ? "Email updated." : res.error! });
    if (res.ok) {
      onEmail(email.trim().toLowerCase());
      setEmail(""); setPassword(""); setEditing(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card title="Your details" description="Only you can see your email address.">
        <Notice result={result} />
        <div className="divide-y divide-zinc-800">
          <Row label="Username" value={`@${username}`} />
          <Row
            label="Email"
            value={account?.email ?? "…"}
            action={
              <button type="button" className={BUTTON_GHOST} onClick={() => { setEditing((v) => !v); setResult(null); }}>
                {editing ? "Cancel" : "Change"}
              </button>
            }
          />
          {editing && (
            <form onSubmit={changeEmail} className="space-y-4 py-4">
              <Field label="New email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
              <Field label="Current password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="submit" disabled={busy} className={BUTTON}>{busy ? "Saving…" : "Update email"}</button>
            </form>
          )}
          <Row
            label="Member since"
            value={account ? new Date(account.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "…"}
          />
        </div>
      </Card>

      <Card title="Username or account closure" description="These are handled by hand, so send us a message.">
        <a href="/contact" className={`${BUTTON_GHOST} inline-block`}>Contact us</a>
      </Card>
    </div>
  );
}
