"use client";

// Shared pieces of the settings sections.

export const INPUT =
  "w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none transition-colors " +
  "placeholder:text-zinc-600 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20";

export const BUTTON =
  "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 " +
  "disabled:cursor-not-allowed disabled:opacity-40";

export const BUTTON_GHOST =
  "rounded-lg border border-zinc-700 px-4 py-2 text-sm font-semibold text-zinc-200 transition-colors hover:border-zinc-500 " +
  "disabled:cursor-not-allowed disabled:opacity-40";

export type Result = { ok: boolean; text: string } | null;

/** A card with a title, a body and an optional bar of actions at the bottom. */
export function Card({ title, description, footer, children }: {
  title: string; description?: React.ReactNode; footer?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/40">
      <div className="p-5 sm:p-6">
        <h2 className="text-base font-semibold text-zinc-100">{title}</h2>
        {description && <p className="mt-1 text-sm text-zinc-500">{description}</p>}
        <div className="mt-5">{children}</div>
      </div>
      {footer && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 bg-zinc-950/40 px-5 py-3 sm:px-6">
          {footer}
        </div>
      )}
    </section>
  );
}

export function Notice({ result }: { result: Result }) {
  if (!result) return null;
  return (
    <div role="status" className={`mb-4 rounded-xl border px-4 py-2.5 text-sm ${
      result.ok ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-500" : "border-red-500/40 bg-red-500/10 text-red-500"
    }`}>
      {result.ok ? "✓ " : "✗ "}{result.text}
    </div>
  );
}

export function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-zinc-300">{label}</span>
      <input {...props} className={INPUT} />
    </label>
  );
}

export type Account = { email: string; createdAt: string; otherSessions: number };

export async function sendAccountAction(body: object): Promise<{ ok: boolean; error?: string }> {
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
