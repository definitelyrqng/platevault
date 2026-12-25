"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UNREAD_EVENT } from "@/app/components/AuthProvider";

type Notif = {
  id: string; type: string; title: string; message: string | null; url: string | null; readAt: string | null; createdAt: string;
};

/* ─── look of each kind: a tinted tile with a line icon ─── */

type Look = { label: string; tone: string; path: string };
const LOOKS: Record<string, Look> = {
  LIKE:           { label: "Likes",      tone: "bg-rose-500/15 text-rose-300",       path: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" },
  COMMENT:        { label: "Comments",   tone: "bg-sky-500/15 text-sky-300",         path: "M4 5h16v11H9l-5 4zM8 9.5h8M8 12.5h5" },
  MENTION:        { label: "Comments",   tone: "bg-sky-500/15 text-sky-300",         path: "M16 12a4 4 0 1 1-4-4 4 4 0 0 1 4 4zm0 0v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1" },
  DM:             { label: "Messages",   tone: "bg-indigo-500/15 text-indigo-300",   path: "M3 6h18v12H3zM3 7l9 7 9-7" },
  MULTISPOT:      { label: "Spots",      tone: "bg-amber-500/15 text-amber-300",     path: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" },
  UPLOAD_DELETED: { label: "Moderation", tone: "bg-red-500/15 text-red-300",         path: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" },
  UPLOAD_FLAGGED: { label: "Moderation", tone: "bg-orange-500/15 text-orange-300",   path: "M6 21V4M6 5h11l-2 4 2 4H6" },
  POLL:           { label: "Community",  tone: "bg-violet-500/15 text-violet-300",   path: "M5 20V10M12 20V4M19 20v-7" },
  CHALLENGE:      { label: "Community",  tone: "bg-emerald-500/15 text-emerald-300", path: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 20h8" },
  MILESTONE:      { label: "Community",  tone: "bg-yellow-500/15 text-yellow-300",   path: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" },
  STREAK:         { label: "Community",  tone: "bg-orange-500/15 text-orange-300",   path: "M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z" },
  SYSTEM:         { label: "System",     tone: "bg-zinc-500/15 text-zinc-300",       path: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v5M12 16.5v.5" },
};
const FALLBACK: Look = LOOKS.SYSTEM;

const FILTERS = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "Messages", label: "Messages" },
  { id: "Likes", label: "Likes" },
  { id: "Comments", label: "Comments" },
  { id: "Spots", label: "Spots" },
  { id: "Community", label: "Community" },
  { id: "Moderation", label: "Moderation" },
] as const;

/** Old notifications start with an emoji in the title; the new look has icons instead. */
const cleanTitle = (t: string) => t.replace(/^[^\p{L}\p{N}@"'(]+/u, "").trim() || t;

function timeAgo(iso: string) {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function dayGroup(iso: string) {
  const d = new Date(iso), now = new Date();
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(now) - start(d)) / 86_400_000);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7) return "This week";
  if (diff < 31) return "This month";
  return "Earlier";
}

function Icon({ look }: { look: Look }) {
  return (
    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${look.tone}`} aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={look.path} /></svg>
    </span>
  );
}

export default function NotificationsPage() {
  const router = useRouter();
  const [items, setItems] = useState<Notif[]>([]);
  const [fresh, setFresh] = useState<Set<string>>(new Set());   // arrived unread while this page was open: keep the "new" look even after the bell clears
  const [loading, setLoading] = useState(true);
  const [authed, setAuthed] = useState(true);
  const [more, setMore] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [unreadCount, setUnreadCount] = useState(0);
  const newest = useRef<string | null>(null);

  const syncCount = useCallback((n: number) => {
    setUnreadCount(n);
    window.dispatchEvent(new CustomEvent(UNREAD_EVENT, { detail: n }));
  }, []);

  // first page
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/notifications", { cache: "no-store" });
        if (res.status === 401) { setAuthed(false); return; }
        if (!res.ok) return;
        const d = await res.json();
        const list: Notif[] = d.notifications ?? [];
        setItems(list);
        setFresh(new Set(list.filter((n) => !n.readAt).map((n) => n.id)));
        setMore(d.nextCursor ?? null);
        setUnreadCount(d.unreadCount ?? 0);
        newest.current = list[0]?.createdAt ?? null;
        // opening the page counts as having seen them: clear the bell after a moment (the rows keep their "new" look until you leave)
        if ((d.unreadCount ?? 0) > 0) {
          setTimeout(async () => {
            const r = await fetch("/api/notifications", { method: "PATCH" }).catch(() => null);
            if (r?.ok) { setItems((cur) => cur.map((n) => (n.readAt ? n : { ...n, readAt: new Date().toISOString() }))); syncCount(0); }
          }, 2500);
        }
      } finally { setLoading(false); }
    })();
  }, [syncCount]);

  // live: new ones appear at the top every 20 s while the tab is visible
  useEffect(() => {
    const t = setInterval(async () => {
      if (document.hidden || !newest.current) return;
      try {
        const r = await fetch(`/api/notifications?after=${encodeURIComponent(newest.current)}`, { cache: "no-store" });
        if (!r.ok) return;
        const d = await r.json();
        const list: Notif[] = d.notifications ?? [];
        if (list.length) {
          newest.current = list[0].createdAt;
          setItems((cur) => { const have = new Set(cur.map((x) => x.id)); return [...list.filter((x) => !have.has(x.id)), ...cur]; });
          setFresh((cur) => new Set([...cur, ...list.map((x) => x.id)]));
          setUnreadCount(d.unreadCount ?? 0);
          window.dispatchEvent(new CustomEvent(UNREAD_EVENT, { detail: d.unreadCount ?? 0 }));
        }
      } catch {}
    }, 20_000);
    return () => clearInterval(t);
  }, []);

  async function loadMore() {
    if (!more || loadingMore) return;
    setLoadingMore(true);
    try {
      const r = await fetch(`/api/notifications?cursor=${encodeURIComponent(more)}`, { cache: "no-store" });
      if (r.ok) {
        const d = await r.json();
        setItems((cur) => { const have = new Set(cur.map((x) => x.id)); return [...cur, ...(d.notifications ?? []).filter((x: Notif) => !have.has(x.id))]; });
        setMore(d.nextCursor ?? null);
      }
    } finally { setLoadingMore(false); }
  }

  async function setRead(ids: string[], read: boolean) {
    setItems((cur) => cur.map((n) => (ids.includes(n.id) ? { ...n, readAt: read ? new Date().toISOString() : null } : n)));
    const r = await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, read }) }).catch(() => null);
    if (r?.ok) { const d = await r.json(); syncCount(d.unreadCount ?? 0); }
  }
  async function markAll() {
    setItems((cur) => cur.map((n) => (n.readAt ? n : { ...n, readAt: new Date().toISOString() })));
    const r = await fetch("/api/notifications", { method: "PATCH" }).catch(() => null);
    if (r?.ok) syncCount(0);
  }
  async function remove(id: string) {
    setItems((cur) => cur.filter((n) => n.id !== id));
    const r = await fetch(`/api/notifications?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
    if (r?.ok) { const d = await r.json(); syncCount(d.unreadCount ?? 0); }
  }
  async function clearRead() {
    if (!window.confirm("Delete all notifications you've already read?")) return;
    setItems((cur) => cur.filter((n) => !n.readAt));
    const r = await fetch("/api/notifications?read=1", { method: "DELETE" }).catch(() => null);
    if (r?.ok) { const d = await r.json(); syncCount(d.unreadCount ?? 0); }
  }

  function open(n: Notif) {
    if (!n.readAt) setRead([n.id], true);
    if (n.url) router.push(n.url);
  }

  const shown = useMemo(() => items.filter((n) => {
    if (filter === "all") return true;
    if (filter === "unread") return fresh.has(n.id) || !n.readAt;
    return (LOOKS[n.type] ?? FALLBACK).label === filter;
  }), [items, filter, fresh]);

  const groups = useMemo(() => {
    const out: { label: string; rows: Notif[] }[] = [];
    for (const n of shown) {
      const g = dayGroup(n.createdAt);
      const last = out[out.length - 1];
      if (last && last.label === g) last.rows.push(n); else out.push({ label: g, rows: [n] });
    }
    return out;
  }, [shown]);

  const hasRead = items.some((n) => n.readAt);

  if (!authed) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <h1 className="text-2xl font-bold">Notifications</h1>
        <p className="mt-2 text-sm text-zinc-400">Log in to see your notifications.</p>
        <Link href="/login?next=/notifications" className="mt-5 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">Log in</Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 pb-24 pt-8 sm:px-6 sm:pt-10">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm text-zinc-500" aria-live="polite">
            {loading ? "Loading…" : unreadCount > 0 ? `${unreadCount} unread` : "You're all caught up"}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={markAll} disabled={!items.some((n) => !n.readAt)}
            className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-200 transition-colors hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-indigo-500/60 disabled:cursor-not-allowed disabled:opacity-40">
            Mark all read
          </button>
          <button type="button" onClick={clearRead} disabled={!hasRead}
            className="rounded-lg border border-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-200 focus-visible:ring-2 focus-visible:ring-indigo-500/60 disabled:cursor-not-allowed disabled:opacity-40">
            Clear read
          </button>
        </div>
      </header>

      <div role="tablist" aria-label="Filter notifications" className="-mx-4 mt-5 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" role="tab" aria-selected={filter === f.id} onClick={() => setFilter(f.id)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${
              filter === f.id ? "border-indigo-500 bg-indigo-600/15 text-indigo-200" : "border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"}`}>
            {f.label}{f.id === "unread" && unreadCount > 0 ? ` · ${unreadCount}` : ""}
          </button>
        ))}
      </div>

      {loading && (
        <div className="mt-6 space-y-2" aria-hidden="true">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex animate-pulse gap-3 rounded-2xl border border-zinc-800/70 bg-zinc-900/30 p-4">
              <div className="h-11 w-11 rounded-xl bg-zinc-800" />
              <div className="flex-1 space-y-2 pt-1"><div className="h-3 w-2/3 rounded bg-zinc-800" /><div className="h-3 w-1/2 rounded bg-zinc-800/70" /></div>
            </div>
          ))}
        </div>
      )}

      {!loading && shown.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/20 px-6 py-14 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-zinc-800/60 text-zinc-400" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21h4" /></svg>
          </span>
          <p className="mt-4 text-sm font-medium text-zinc-200">{filter === "all" ? "Nothing here yet" : filter === "unread" ? "No unread notifications" : "Nothing in this category"}</p>
          <p className="mt-1 text-xs text-zinc-500">{filter === "all" ? "Likes, comments, messages and news about your spots will show up here." : "Try another filter."}</p>
        </div>
      )}

      {!loading && groups.map((g) => (
        <section key={g.label} className="mt-7" aria-label={g.label}>
          <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">{g.label}</h2>
          <ul className="space-y-2">
            {g.rows.map((n) => {
              const look = LOOKS[n.type] ?? FALLBACK;
              const isNew = fresh.has(n.id);
              const unread = !n.readAt || isNew;
              return (
                <li key={n.id} className="group relative">
                  <div
                    className={`flex items-start gap-3.5 rounded-2xl border p-4 pr-3 transition-colors ${
                      unread ? "border-indigo-800/50 bg-indigo-950/25 hover:bg-indigo-950/40" : "border-zinc-800/80 bg-zinc-900/30 hover:bg-zinc-900/60"}`}>
                    {n.url ? (
                      <button type="button" onClick={() => open(n)} className="flex min-w-0 flex-1 items-start gap-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 rounded-lg">
                        <Body n={n} look={look} unread={unread} />
                      </button>
                    ) : (
                      <div className="flex min-w-0 flex-1 items-start gap-3.5"><Body n={n} look={look} unread={unread} /></div>
                    )}
                    <div className="flex shrink-0 items-center gap-0.5 self-center opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                      <button type="button" onClick={() => setRead([n.id], !n.readAt)} aria-label={n.readAt ? "Mark as unread" : "Mark as read"} title={n.readAt ? "Mark as unread" : "Mark as read"}
                        className="grid h-8 w-8 place-items-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:ring-2 focus-visible:ring-indigo-500/60">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill={n.readAt ? "none" : "currentColor"} stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="5" /></svg>
                      </button>
                      <button type="button" onClick={() => remove(n.id)} aria-label="Delete notification" title="Delete"
                        className="grid h-8 w-8 place-items-center rounded-lg text-zinc-500 transition-colors hover:bg-red-950/50 hover:text-red-300 focus-visible:ring-2 focus-visible:ring-indigo-500/60">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {!loading && more && filter === "all" && (
        <div className="mt-6 text-center">
          <button type="button" onClick={loadMore} disabled={loadingMore}
            className="rounded-xl border border-zinc-700 px-5 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-indigo-500/60 disabled:opacity-50">
            {loadingMore ? "Loading…" : "Show older"}
          </button>
        </div>
      )}
      {!loading && more && filter !== "all" && (
        <p className="mt-6 text-center text-xs text-zinc-600">Older notifications are under “All”.</p>
      )}
    </main>
  );
}

function Body({ n, look, unread }: { n: Notif; look: Look; unread: boolean }) {
  return (
    <>
      <span className="relative">
        <Icon look={look} />
        {unread && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-zinc-950 bg-indigo-500" aria-label="Unread" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-3">
          <span className={`text-sm leading-snug ${unread ? "font-semibold text-zinc-50" : "font-medium text-zinc-300"}`}>{cleanTitle(n.title)}</span>
          <time dateTime={n.createdAt} title={new Date(n.createdAt).toLocaleString()} className="shrink-0 pt-0.5 text-xs text-zinc-500">{timeAgo(n.createdAt)}</time>
        </span>
        {n.message && <span className="mt-0.5 block text-[13px] leading-relaxed text-zinc-400">{n.message}</span>}
      </span>
    </>
  );
}
