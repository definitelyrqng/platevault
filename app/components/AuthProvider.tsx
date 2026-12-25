"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { SessionUser } from "@/app/lib/session";

type Auth = { user: SessionUser | null; unread: number };
const AuthContext = createContext<Auth>({ user: null, unread: 0 });

/** Anything that changes the unread count (the notifications page) can tell the bell right away: window.dispatchEvent(new CustomEvent("pv-unread", { detail: n })). */
export const UNREAD_EVENT = "pv-unread";

/**
 * Who is logged in, resolved on the server in the root layout and handed down.
 * Components read it with useAuth() instead of asking /api/auth/me after the
 * page has loaded - so buttons and the header are right on the very first paint.
 * (Login / logout do a full page load, which refreshes this.)
 * The unread number then stays live: it refreshes every 45 s while the tab is open and instantly when the notifications page changes it.
 */
export function AuthProvider({ user, unread: initialUnread, children }: Auth & { children: React.ReactNode }) {
  const [unread, setUnread] = useState(initialUnread);

  useEffect(() => {
    if (!user) return;
    const onEvent = (e: Event) => { const n = (e as CustomEvent<number>).detail; if (typeof n === "number") setUnread(n); };
    window.addEventListener(UNREAD_EVENT, onEvent);
    let stopped = false;
    const poll = async () => {
      if (stopped || document.hidden) return;
      try {
        const r = await fetch("/api/notifications?count=1", { cache: "no-store" });
        if (r.ok) { const d = await r.json(); if (!stopped && typeof d.unreadCount === "number") setUnread(d.unreadCount); }
      } catch {}
    };
    const t = setInterval(poll, 45_000);
    const onVisible = () => { if (!document.hidden) poll(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { stopped = true; clearInterval(t); window.removeEventListener(UNREAD_EVENT, onEvent); document.removeEventListener("visibilitychange", onVisible); };
  }, [user]);

  return <AuthContext.Provider value={{ user, unread }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
