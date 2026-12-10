"use client";

import { useEffect, useState } from "react";
import AccountSection from "./AccountSection";
import AppearanceSection from "./AppearanceSection";
import ProfileSection, { type Me } from "./ProfileSection";
import SecuritySection from "./SecuritySection";
import type { Account } from "./ui";

const SECTIONS = [
  { id: "profile",    label: "Profile",    icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" },
  { id: "account",    label: "Account",    icon: "M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" },
  { id: "security",   label: "Security",   icon: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" },
  { id: "appearance", label: "Appearance", icon: "M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" },
] as const;
type SectionId = (typeof SECTIONS)[number]["id"];

function Icon({ d }: { d: string }) {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export default function SettingsPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<SectionId>("profile");

  useEffect(() => {
    fetch("/api/users/me/profile", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => { if (d.user) setMe(d.user); })
      .catch(() => {})
      .finally(() => setLoading(false));
    fetch("/api/users/me/account", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setAccount)
      .catch(() => {});
  }, []);

  // the section lives in the address (#security), so it can be linked and survives a reload
  useEffect(() => {
    const read = () => {
      const hash = window.location.hash.slice(1);
      setSection(SECTIONS.find((s) => s.id === hash)?.id ?? "profile");
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  function open(id: SectionId) {
    setSection(id);
    window.history.replaceState(null, "", `#${id}`);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  if (loading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-700 border-t-zinc-300" />
      </main>
    );
  }

  if (!me) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center text-zinc-100">
        <div className="text-center">
          <p className="text-zinc-400">You need to be logged in to change your settings.</p>
          <a href="/login?next=/settings/profile" className="mt-4 inline-block text-sm text-zinc-200 underline">Log in</a>
        </div>
      </main>
    );
  }

  // phones: icon over label in an even row; wider screens: a sidebar list
  const navItem = "flex flex-col items-center gap-1 whitespace-nowrap rounded-lg px-1 py-2 text-xs font-medium transition-colors md:flex-row md:gap-2.5 md:px-3 md:text-sm";

  return (
    <main className="mx-auto max-w-5xl px-4 pb-24 pt-8 text-zinc-100 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-zinc-800 pb-5">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-zinc-500">Signed in as <span className="text-zinc-300">@{me.username}</span></p>
        </div>
        <a href={`/u/${me.numericId}`} className="text-sm font-medium text-indigo-400 hover:text-indigo-300">View profile →</a>
      </header>

      <div className="gap-8 md:grid md:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="mb-5 min-w-0 md:mb-0">
          <div className="grid grid-cols-4 gap-1 md:sticky md:top-20 md:flex md:flex-col">
            {SECTIONS.map((s) => (
              <button key={s.id} type="button" onClick={() => open(s.id)} aria-current={section === s.id ? "page" : undefined}
                className={`${navItem} ${section === s.id ? "bg-indigo-600 text-white" : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"}`}>
                <Icon d={s.icon} />{s.label}
              </button>
            ))}
            <div className="hidden border-t border-zinc-800 md:my-2 md:block" />
            {me.role === "SUPERADMIN" && (
              <a href="/settings/catalog" className={`${navItem} col-span-2 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100`}>
                <Icon d="M4 6h16M4 12h16M4 18h10" />Car catalog
              </a>
            )}
            <button type="button" onClick={logout} className={`${navItem} ${me.role === "SUPERADMIN" ? "col-span-2" : "col-span-4"} text-zinc-400 hover:bg-red-500/10 hover:text-red-500`}>
              <Icon d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />Log out
            </button>
          </div>
        </nav>

        {/* sections stay mounted so half-typed text is not lost when switching */}
        <div className="min-w-0 max-w-2xl">
          <div hidden={section !== "profile"}>
            <ProfileSection me={me} onChange={(patch) => setMe((m) => (m ? { ...m, ...patch } : m))} />
          </div>
          <div hidden={section !== "account"}>
            <AccountSection username={me.username} account={account} onEmail={(email) => setAccount((a) => (a ? { ...a, email } : a))} />
          </div>
          <div hidden={section !== "security"}>
            <SecuritySection username={me.username} account={account} onSessionsCleared={() => setAccount((a) => (a ? { ...a, otherSessions: 0 } : a))} />
          </div>
          <div hidden={section !== "appearance"}>
            <AppearanceSection />
          </div>
        </div>
      </div>
    </main>
  );
}
