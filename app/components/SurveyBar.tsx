"use client";
import { useEffect, useState } from "react";
import type { SurveyView } from "@/app/lib/survey";

/**
 * Site-wide question from the admins (e.g. "which country next?").
 * Shown under the announcement bar until it is closed or the visitor dismisses it.
 * Results appear after voting; the vote can be changed while the survey is open.
 */
export default function SurveyBar() {
  const [survey, setSurvey] = useState<SurveyView | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const [hidden, setHidden] = useState(true);
  const [busy, setBusy] = useState(false);
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/survey").then((r) => r.json()).then((d) => {
      if (!d.survey) return;
      let dismissed = false;
      try { dismissed = Boolean(localStorage.getItem(`pv-survey-${d.survey.id}`)); } catch {}
      setSurvey(d.survey); setLoggedIn(d.loggedIn); setHidden(dismissed);
    }).catch(() => {});
  }, []);

  if (!survey || hidden) return null;

  function dismiss() {
    try { localStorage.setItem(`pv-survey-${survey!.id}`, "1"); } catch {}
    setHidden(true);
  }

  async function vote(optionId: string) {
    setBusy(true); setError("");
    try {
      const r = await fetch("/api/survey", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ surveyId: survey!.id, optionId }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Could not save your vote");
      setSurvey(d.survey); setChanging(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your vote");
    } finally { setBusy(false); }
  }

  const showResults = survey.myVote && !changing;

  return (
    <div className="relative z-40 border-b border-zinc-800 bg-zinc-900">
      <div className="mx-auto max-w-6xl px-4 py-3 pr-12 sm:px-6 sm:pr-14">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-indigo-400">Vote</span>
          <p className="text-sm font-medium text-zinc-100">{survey.question}</p>
          {showResults && <span className="font-mono text-xs text-zinc-500">{survey.total} {survey.total === 1 ? "vote" : "votes"}</span>}
        </div>

        {showResults ? (
          <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {survey.options.map((o) => {
              const pct = survey.total ? Math.round((o.votes / survey.total) * 100) : 0;
              const mine = o.id === survey.myVote;
              return (
                <div key={o.id} className="relative overflow-hidden rounded-md border border-zinc-700 px-3 py-1.5 text-sm">
                  <div className={`absolute inset-y-0 left-0 ${mine ? "bg-indigo-600/40" : "bg-zinc-700/50"}`} style={{ width: `${pct}%` }} />
                  <div className="relative flex justify-between gap-3">
                    <span className={mine ? "font-semibold text-zinc-50" : "text-zinc-200"}>{o.label}</span>
                    <span className="font-mono text-xs tabular-nums text-zinc-400">{pct}%</span>
                  </div>
                </div>
              );
            })}
            <button onClick={() => setChanging(true)} className="self-center text-left font-mono text-xs text-zinc-500 hover:text-zinc-200">Change my vote</button>
          </div>
        ) : (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {survey.options.map((o) => (
              <button key={o.id} disabled={busy || !loggedIn} onClick={() => vote(o.id)}
                className="rounded-md border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 transition-colors hover:border-indigo-500 hover:text-zinc-50 disabled:opacity-50">
                {o.label}
              </button>
            ))}
            {!loggedIn && <a href="/login" className="text-sm text-indigo-400 underline underline-offset-2">Log in to vote</a>}
            {error && <span className="text-sm text-red-400">{error}</span>}
          </div>
        )}
      </div>
      <button onClick={dismiss} aria-label="Hide this question" className="absolute right-3 top-2.5 grid h-7 w-7 place-items-center rounded-md text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200">×</button>
    </div>
  );
}
