"use client";
import { useState } from "react";
import type { SurveyView } from "@/app/lib/survey";

/** Start or close the site-wide question (shown to everyone as a bar under the announcement). */
export default function SurveySettings({ initial }: { initial: SurveyView | null }) {
  const [survey, setSurvey] = useState<SurveyView | null>(initial);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function send(body: object) {
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/admin/survey", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Failed");
      setSurvey(d.survey);
      if (d.survey) { setQuestion(""); setOptions(""); }
      setMsg(d.survey ? "Question is live" : "Question closed");
    } catch (e) { setMsg(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(false); }
  }

  const field = "w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500";
  return (
    <section className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
      <h2 className="text-sm font-semibold text-zinc-100">Site-wide question</h2>
      <p className="mt-1 text-xs text-zinc-500">Shown to everyone under the announcement. Logged-in members vote once and can change it. Starting a new one closes the current one.</p>

      {survey && (
        <div className="mt-3 rounded-md border border-zinc-700 p-3 text-sm">
          <div className="font-medium text-zinc-100">{survey.question}</div>
          <ul className="mt-2 space-y-0.5 font-mono text-xs text-zinc-400">
            {[...survey.options].sort((a, b) => b.votes - a.votes).map((o) => (
              <li key={o.id} className="flex justify-between"><span>{o.label}</span><span>{o.votes}</span></li>
            ))}
          </ul>
          <div className="mt-2 flex items-center justify-between text-xs text-zinc-500">
            <span>{survey.total} votes</span>
            <button disabled={busy} onClick={() => send({ close: true })} className="rounded-md border border-zinc-700 px-2.5 py-1 text-zinc-200 hover:border-red-500 hover:text-red-400">Close question</button>
          </div>
        </div>
      )}

      <div className="mt-3 space-y-2">
        <input className={field} placeholder="Which country should we add next?" value={question} maxLength={200} onChange={(e) => setQuestion(e.target.value)} />
        <textarea className={field} rows={5} placeholder={"One answer per line\nSlovenia\nSlovakia\nPoland"} value={options} onChange={(e) => setOptions(e.target.value)} />
        <div className="flex items-center gap-3">
          <button disabled={busy} onClick={() => send({ question, options: options.split("\n") })} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50">Start question</button>
          {msg && <span className="text-xs text-zinc-400">{msg}</span>}
        </div>
      </div>
    </section>
  );
}
