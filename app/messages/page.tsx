"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

type Person = { numericId: number; username: string; avatarUrl: string | null };
type Conversation = { partner: Person; lastMessage: string; lastAt: string; unread: number };
type Message = { id: string; numericId: number; content: string; senderId: string; readAt: string | null; createdAt: string; pending?: boolean; failed?: boolean };

const MAX = 2000;

function relativeTime(iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
}

function Avatar({ user, size = 40 }: { user: { username: string; avatarUrl: string | null }; size?: number }) {
  return user.avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={user.avatarUrl} alt="" style={{ width: size, height: size }} className="shrink-0 rounded-full object-cover" />
  ) : (
    <div style={{ width: size, height: size }} className="grid shrink-0 place-items-center rounded-full bg-zinc-800 text-xs font-bold text-zinc-400">
      {user.username.slice(0, 2).toUpperCase()}
    </div>
  );
}

function MessagesInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const withId = searchParams.get("with");

  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [partner, setPartner] = useState<Person | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [meId, setMeId] = useState<string | null>(null);
  const [loadingChat, setLoadingChat] = useState(false);
  const [blockedByMe, setBlockedByMe] = useState(false);
  const [blockedMe, setBlockedMe] = useState(false);
  const [notice, setNotice] = useState("");
  const [text, setText] = useState("");
  const [reportFor, setReportFor] = useState<Message | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Person[]>([]);
  const [filter, setFilter] = useState("");

  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);                 // keep the view pinned to the newest message unless the reader scrolled up
  const textRef = useRef<HTMLTextAreaElement>(null);
  const lastId = useRef(0);                   // highest real message number we have, for live updates

  const loadInbox = useCallback(async () => {
    try {
      const d = await (await fetch("/api/dm")).json();
      if (d.conversations) setConversations(d.conversations);
      else setConversations((cur) => cur ?? []);
    } catch { setConversations((cur) => cur ?? []); }
  }, []);

  useEffect(() => {
    loadInbox();
    const t = setInterval(loadInbox, 15000);
    return () => clearInterval(t);
  }, [loadInbox]);

  // Open a conversation
  useEffect(() => {
    setNotice(""); setReportFor(null); setText("");
    if (!withId) { setPartner(null); setMessages([]); return; }
    let cancelled = false;
    setLoadingChat(true);
    stick.current = true;
    fetch(`/api/dm?with=${withId}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        if (!d.partner) { setNotice(d.error ?? "Could not open this conversation."); setPartner(null); return; }
        setPartner(d.partner); setMeId(d.meId ?? null);
        setMessages(d.messages ?? []);
        lastId.current = Math.max(0, ...(d.messages ?? []).map((m: Message) => m.numericId));
        setBlockedByMe(!!d.blockedByMe); setBlockedMe(!!d.blockedMe);
        loadInbox();
      })
      .catch(() => { if (!cancelled) setNotice("Could not open this conversation."); })
      .finally(() => { if (!cancelled) setLoadingChat(false); });
    return () => { cancelled = true; };
  }, [withId, loadInbox]);

  // Live updates: look for new messages every few seconds while a chat is open and the tab is visible
  useEffect(() => {
    if (!withId || !partner) return;
    const t = setInterval(async () => {
      if (document.hidden) return;
      try {
        const d = await (await fetch(`/api/dm?with=${withId}&after=${lastId.current}`)).json();
        if (Array.isArray(d.messages) && d.messages.length) {
          lastId.current = Math.max(lastId.current, ...d.messages.map((m: Message) => m.numericId));
          setMessages((cur) => {
            const have = new Set(cur.map((m) => m.numericId));
            return [...cur, ...d.messages.filter((m: Message) => !have.has(m.numericId))];
          });
          loadInbox();
        }
        if (typeof d.blockedMe === "boolean") setBlockedMe(d.blockedMe);
      } catch { /* try again next tick */ }
    }, 4000);
    return () => clearInterval(t);
  }, [withId, partner, loadInbox]);

  // Keep the newest message in view
  useEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages, loadingChat]);

  function onScroll() {
    const el = scroller.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  // Grow the box as you type
  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 140) + "px";
  }, [text]);

  async function deliver(temp: Message, content: string) {
    try {
      const res = await fetch("/api/dm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toNumericId: partner!.numericId, content }),
      });
      const data = await res.json();
      if (res.ok && data.message) {
        lastId.current = Math.max(lastId.current, data.message.numericId);
        setMessages((cur) => cur.map((m) => (m.id === temp.id ? data.message : m)));
        loadInbox();
      } else {
        setMessages((cur) => cur.filter((m) => m.id !== temp.id));
        setNotice(data.error ?? "Could not send.");
        setText((t) => t || content);
      }
    } catch {
      setMessages((cur) => cur.map((m) => (m.id === temp.id ? { ...m, pending: false, failed: true } : m)));
    }
  }

  function send() {
    const content = text.trim();
    if (!content || !partner || !meId) return;
    const temp: Message = { id: `tmp-${Date.now()}`, numericId: 0, content, senderId: meId, readAt: null, createdAt: new Date().toISOString(), pending: true };
    stick.current = true;
    setMessages((cur) => [...cur, temp]);
    setText(""); setNotice("");
    deliver(temp, content);
  }

  function retry(m: Message) {
    setMessages((cur) => cur.map((x) => (x.id === m.id ? { ...x, failed: false, pending: true } : x)));
    deliver(m, m.content);
  }

  async function unsend(m: Message) {
    if (!confirm("Delete this message for both of you?")) return;
    const res = await fetch(`/api/dm?id=${m.numericId}`, { method: "DELETE" });
    if (res.ok) { setMessages((cur) => cur.filter((x) => x.id !== m.id)); loadInbox(); }
  }

  async function toggleBlock() {
    if (!partner) return;
    if (!blockedByMe && !confirm(`Block @${partner.username}? Neither of you will be able to message the other.`)) return;
    const res = await fetch("/api/users/block", {
      method: blockedByMe ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ numericId: partner.numericId }),
    });
    if (res.ok) { setBlockedByMe(!blockedByMe); setNotice(""); loadInbox(); }
  }

  async function submitReport() {
    if (!reportFor) return;
    const res = await fetch("/api/dm/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageNumericId: reportFor.numericId, reason: reportReason }),
    });
    setNotice(res.ok ? "Thanks. The moderators will look at that message." : "Could not send the report. Try again.");
    setReportFor(null); setReportReason("");
  }

  // Find someone to write to
  useEffect(() => {
    const q = query.trim().replace(/^@/, "");
    if (!q) { setResults([]); return; }
    const t = setTimeout(async () => {
      try {
        const d = await (await fetch(`/api/users/search?q=${encodeURIComponent(q)}&limit=5`)).json();
        setResults(d.users ?? []);
      } catch { setResults([]); }
    }, 200);
    return () => clearTimeout(t);
  }, [query]);

  function open(p: Person) {
    setQuery(""); setResults([]);
    router.push(`/messages?with=${p.numericId}`);
  }

  const shown = (conversations ?? []).filter((c) => !filter.trim() || c.partner.username.toLowerCase().includes(filter.trim().replace(/^@/, "").toLowerCase()));
  const totalUnread = (conversations ?? []).reduce((n, c) => n + c.unread, 0);

  // chat body with day dividers and grouped bubbles
  const rows: React.ReactNode[] = [];
  let prevDay = "";
  messages.forEach((m, i) => {
    const mine = m.senderId === meId;
    const day = new Date(m.createdAt).toDateString();
    if (day !== prevDay) {
      prevDay = day;
      rows.push(<div key={`d-${day}`} className="my-3 text-center text-[11px] font-medium uppercase tracking-wider text-zinc-600">{dayLabel(m.createdAt)}</div>);
    }
    const prev = messages[i - 1];
    const next = messages[i + 1];
    const sameAsPrev = prev && prev.senderId === m.senderId && new Date(prev.createdAt).toDateString() === day;
    const sameAsNext = next && next.senderId === m.senderId && new Date(next.createdAt).toDateString() === day;
    rows.push(
      <div key={m.id} className={`group flex items-end gap-2 ${mine ? "justify-end" : "justify-start"} ${sameAsPrev ? "mt-0.5" : "mt-3"}`}>
        {!mine && partner && (sameAsNext ? <div className="w-7 shrink-0" /> : <Avatar user={partner} size={28} />)}
        <div className={`max-w-[78%] ${mine ? "items-end" : "items-start"} flex flex-col`}>
          <div className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
            mine ? "bg-indigo-600 text-white" : "bg-zinc-800 text-zinc-100"} ${m.pending ? "opacity-60" : ""} ${m.failed ? "ring-1 ring-red-500" : ""}`}>
            {m.content}
          </div>
          {!sameAsNext && (
            <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-zinc-500">
              <span>{clock(m.createdAt)}</span>
              {mine && m.readAt && !m.pending && <span>Seen</span>}
              {m.failed && <button type="button" onClick={() => retry(m)} className="text-red-400 underline">Not sent. Retry</button>}
              {m.pending && <span>Sending</span>}
            </div>
          )}
        </div>
        {!m.pending && !m.failed && (
          <div className="mb-1 hidden gap-2 text-[11px] text-zinc-600 group-hover:flex">
            {mine
              ? <button type="button" onClick={() => unsend(m)} className="hover:text-red-300">Delete</button>
              : <button type="button" onClick={() => { setReportFor(m); setReportReason(""); }} className="hover:text-red-300">Report</button>}
          </div>
        )}
      </div>
    );
  });

  const chatOpen = !!withId;

  return (
    <main className="mx-auto max-w-6xl px-3 pb-6 pt-6 sm:px-4">
      <div className="mb-4 flex items-baseline gap-3">
        <h1 className="text-2xl font-black text-zinc-50">Messages</h1>
        {totalUnread > 0 && <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-xs font-bold text-white">{totalUnread} new</span>}
      </div>

      <div className="grid h-[calc(100dvh-11rem)] min-h-[420px] overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/30 md:grid-cols-[320px_1fr]">
        {/* Conversations */}
        <aside className={`${chatOpen ? "hidden md:flex" : "flex"} min-h-0 flex-col border-zinc-800 md:border-r`}>
          <div className="relative space-y-2 border-b border-zinc-800 p-3">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Start a new chat: search a username"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-600/60" />
            {results.length > 0 && (
              <ul className="absolute inset-x-3 top-[3.2rem] z-10 overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900 shadow-xl">
                {results.map((u) => (
                  <li key={u.numericId}>
                    <button type="button" onClick={() => open(u)} className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-zinc-200 hover:bg-zinc-800">
                      <Avatar user={u} size={28} /> @{u.username}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {(conversations?.length ?? 0) > 6 && (
              <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter your chats"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs outline-none focus:border-indigo-600/60" />
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {conversations === null ? (
              <div className="space-y-3 p-4">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-zinc-800/50" />)}</div>
            ) : shown.length === 0 ? (
              <p className="p-6 text-center text-sm text-zinc-500">
                {conversations.length === 0 ? "No chats yet. Search for a member above to say hi." : "No chats match."}
              </p>
            ) : (
              shown.map((c) => (
                <a key={c.partner.numericId} href={`/messages?with=${c.partner.numericId}`}
                  className={`flex items-center gap-3 px-4 py-3 transition-colors hover:bg-zinc-800/50 ${withId === String(c.partner.numericId) ? "bg-indigo-500/10" : ""}`}>
                  <Avatar user={c.partner} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`truncate text-sm ${c.unread ? "font-bold text-zinc-50" : "font-medium text-zinc-200"}`}>@{c.partner.username}</span>
                      <span className="shrink-0 text-[11px] text-zinc-600">{relativeTime(c.lastAt)}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2">
                      <p className={`flex-1 truncate text-xs ${c.unread ? "text-zinc-300" : "text-zinc-500"}`}>{c.lastMessage}</p>
                      {c.unread > 0 && <span className="grid h-4 min-w-4 shrink-0 place-items-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">{c.unread}</span>}
                    </div>
                  </div>
                </a>
              ))
            )}
          </div>
        </aside>

        {/* Chat */}
        <section className={`${chatOpen ? "flex" : "hidden md:flex"} min-h-0 flex-col`}>
          {!chatOpen ? (
            <div className="grid flex-1 place-items-center p-8 text-center text-sm text-zinc-500">Pick a chat, or search for someone to message.</div>
          ) : loadingChat ? (
            <div className="grid flex-1 place-items-center text-sm text-zinc-600">Loading...</div>
          ) : !partner ? (
            <div className="grid flex-1 place-items-center p-8 text-center text-sm text-zinc-400">{notice || "Conversation not found."}</div>
          ) : (
            <>
              <header className="flex items-center gap-3 border-b border-zinc-800 px-3 py-2.5 sm:px-4">
                <a href="/messages" className="rounded-lg px-2 py-1 text-sm text-zinc-400 hover:bg-zinc-800 hover:text-white md:hidden" aria-label="Back to chats">Back</a>
                <a href={`/u/${partner.numericId}`} className="flex min-w-0 items-center gap-2.5 hover:opacity-90">
                  <Avatar user={partner} size={36} />
                  <span className="truncate text-sm font-semibold text-zinc-100">@{partner.username}</span>
                </a>
                <button type="button" onClick={toggleBlock}
                  className="ml-auto rounded-lg border border-zinc-700 px-3 py-1 text-xs font-medium text-zinc-300 transition-colors hover:border-red-800 hover:text-red-300">
                  {blockedByMe ? "Unblock" : "Block"}
                </button>
              </header>

              <div ref={scroller} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-4">
                {messages.length === 0
                  ? <p className="py-12 text-center text-sm text-zinc-600">No messages yet. Say hi to @{partner.username}.</p>
                  : rows}
              </div>

              <div className="border-t border-zinc-800 p-3">
                {reportFor && (
                  <div className="mb-3 space-y-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                    <p className="text-xs text-zinc-400">Report this message to the moderators: <span className="text-zinc-300">&ldquo;{reportFor.content.slice(0, 120)}&rdquo;</span></p>
                    <input value={reportReason} onChange={(e) => setReportReason(e.target.value)} maxLength={300} placeholder="What is wrong? (optional)"
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm outline-none focus:border-indigo-600/60" />
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setReportFor(null)} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800">Cancel</button>
                      <button type="button" onClick={submitReport} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500">Send report</button>
                    </div>
                  </div>
                )}
                {notice && <p className="mb-2 text-xs text-amber-300">{notice}</p>}
                {blockedByMe ? (
                  <p className="py-2 text-center text-sm text-zinc-500">You blocked this person. Unblock them above to write again.</p>
                ) : blockedMe ? (
                  <p className="py-2 text-center text-sm text-zinc-500">You can&apos;t message this person.</p>
                ) : (
                  <div className="flex items-end gap-2">
                    <textarea ref={textRef} value={text} rows={1} maxLength={MAX} placeholder="Write a message"
                      onChange={(e) => setText(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
                      className="max-h-36 min-w-0 flex-1 resize-none rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-sm outline-none focus:border-indigo-600/60" />
                    <button type="button" onClick={send} disabled={!text.trim()}
                      className="shrink-0 rounded-2xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-40">
                      Send
                    </button>
                  </div>
                )}
                {text.length > MAX - 200 && <p className="mt-1 text-right text-[11px] text-zinc-500">{text.length}/{MAX}</p>}
                {!blockedByMe && !blockedMe && <p className="mt-1.5 hidden text-[11px] text-zinc-600 sm:block">Enter to send, Shift+Enter for a new line.</p>}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

export default function MessagesPage() {
  return (
    <Suspense>
      <MessagesInner />
    </Suspense>
  );
}
