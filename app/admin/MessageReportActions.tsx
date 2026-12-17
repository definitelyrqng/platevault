"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Mark a reported private message done (or reopen it) and delete the report. */
export default function MessageReportActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const done = status === "DONE";

  async function run(init: RequestInit) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/message-reports/${id}`, { ...init, headers: { "Content-Type": "application/json" } });
      if (res.ok) router.refresh();
    } finally { setBusy(false); }
  }

  const btn = "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" disabled={busy} onClick={() => run({ method: "PATCH", body: JSON.stringify({ action: done ? "reopen" : "resolve" }) })}
        className={`${btn} ${done ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800" : "border-emerald-800/60 text-emerald-300 hover:bg-emerald-950/30"}`}>
        {done ? "Reopen" : "Mark done"}
      </button>
      <button type="button" disabled={busy} onClick={() => { if (confirm("Delete this report?")) run({ method: "DELETE" }); }}
        className={`${btn} border-red-900/60 text-red-300 hover:bg-red-950/30`}>Delete report</button>
    </div>
  );
}
