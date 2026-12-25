"use client";

import { roleLabel } from "@/app/lib/roles";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import CompanyPicker from "@/app/components/CompanyPicker";
import TagPicker from "@/app/components/TagPicker";
import { COUNTRY_META } from "@/app/lib/countries";
import PlateEditor from "@/app/components/PlateEditor";

/**
 * One moderation panel per spot (replaces the old tag editor + two-tab admin box).
 *   Moderators:  hide / restore, edit tags
 *   Admins:      + edit every field, delete
 * One section is open at a time; quick actions are always one click away.
 */

type Fields = {
  plateText: string; plateType: string; plateRegion: string; country: string; location: string;
  description: string; brand: string; model: string; generation: string; trim: string;
  color: string; badge: string; companyId: string | null; tags: string[];
};
type View = null | "edit" | "hide" | "delete";
type Row = { id: number; name: string; gapBefore?: boolean };

const COUNTRIES = Object.entries(COUNTRY_META).map(([slug, m]) => ({ slug, name: m.name })).sort((a, b) => a.name.localeCompare(b.name));

const INPUT = "h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 outline-none transition-colors placeholder:text-zinc-600 focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-40";
const LABEL = "mb-1 block text-[11px] font-medium uppercase tracking-wide text-zinc-500";

function Btn({ children, onClick, tone = "default", disabled, active }: {
  children: React.ReactNode; onClick: () => void; tone?: "default" | "danger" | "good"; disabled?: boolean; active?: boolean;
}) {
  const tones = {
    default: "border-zinc-700 text-zinc-200 hover:bg-zinc-800",
    danger: "border-red-900/60 text-red-300 hover:bg-red-950/40",
    good: "border-emerald-800/60 text-emerald-300 hover:bg-emerald-950/30",
  } as const;
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-40 ${tones[tone]} ${active ? "bg-zinc-800 ring-1 ring-zinc-600" : ""}`}>
      {children}
    </button>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-4">
      <legend className="px-1.5 text-sm font-semibold text-zinc-100">{title}{hint && <span className="ml-2 text-xs font-normal text-zinc-500">{hint}</span>}</legend>
      <div className="mt-1 space-y-4">{children}</div>
    </fieldset>
  );
}

export default function SpotModPanel({ uploadId, role, initial, initialHidden }: {
  uploadId: string;
  role: "SUPERADMIN" | "ADMIN" | "MOD";
  initial: Fields;
  initialHidden: boolean;
}) {
  const router = useRouter();
  const canEdit = role === "SUPERADMIN" || role === "ADMIN";

  const [view, setView] = useState<View>(null);
  const [f, setF] = useState<Fields>(initial);
  const set = <K extends keyof Fields>(k: K, v: Fields[K]) => setF((s) => ({ ...s, [k]: v }));
  const [hidden, setHidden] = useState(initialHidden);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const dirty = JSON.stringify(f) !== JSON.stringify(initial);

  // Catalog (brand → model → generation) is only loaded when the edit form opens
  const [brands, setBrands] = useState<Row[]>([]);
  const [models, setModels] = useState<Row[]>([]);
  const [gens, setGens] = useState<Row[]>([]);
  useEffect(() => {
    if (view !== "edit" || !canEdit || brands.length) return;
    fetch("/api/catalog").then((r) => r.json()).then((d: Row[]) => setBrands(d)).catch(() => {});
  }, [view, canEdit, brands.length]);
  const brandId = brands.find((b) => b.name === f.brand)?.id;
  useEffect(() => {
    if (!brandId) { setModels([]); return; }
    fetch(`/api/catalog/brands/${brandId}/models`).then((r) => r.json()).then(setModels).catch(() => {});
  }, [brandId]);
  const modelId = models.find((m) => m.name === f.model)?.id;
  useEffect(() => {
    if (!modelId) { setGens([]); return; }
    fetch(`/api/catalog/models/${modelId}/generations`).then((r) => r.json()).then(setGens).catch(() => {});
  }, [modelId]);

  function flash(ok: boolean, text: string) {
    setMsg({ ok, text });
    setTimeout(() => setMsg((m) => (m?.text === text ? null : m)), ok ? 3000 : 8000);
  }
  function closeEdit() {
    if (dirty && !window.confirm("Discard your changes?")) return;
    setF(initial); setView(null); setMsg(null);
  }

  // The edit window: Esc closes it, Tab stays inside, the page behind doesn't scroll, focus goes back to the button afterwards
  useEffect(() => {
    if (view !== "edit") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); closeEdit(); return; }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const els = [...dialogRef.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null);
      if (!els.length) return;
      const first = els[0], last = els[els.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; triggerRef.current?.focus(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const open = (v: View) => { setView((cur) => (cur === v ? null : v)); setReason(""); setMsg(null); };

  async function call(url: string, method: string, body?: unknown) {
    setBusy(true);
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok, data };
    } catch {
      return { ok: false, data: {} };
    } finally {
      setBusy(false);
    }
  }

  async function toggleHidden(next: boolean) {
    const r = await call(`/api/admin/uploads/${uploadId}/visibility`, "PATCH", { hidden: next, reason: next ? reason.trim() || null : null });
    if (!r.ok) return flash(false, "Couldn't change visibility.");
    setHidden(next); setView(null); setReason("");
    flash(true, next ? "Spot hidden." : "Spot is visible again.");
    router.refresh();
  }

  async function save() {
    if (canEdit) {
      const r = await call(`/api/uploads/${uploadId}`, "PATCH", {
        plateText: f.plateText, plateType: f.plateType, plateRegion: f.plateRegion, country: f.country,
        location: f.location, description: f.description, brand: f.brand, model: f.model,
        generation: f.generation, trim: f.trim, color: f.color, badge: f.badge, companyId: f.companyId,
      });
      if (!r.ok) return flash(false, (r.data as { error?: string }).error ?? "Save failed.");
    }
    if (JSON.stringify(f.tags) !== JSON.stringify(initial.tags) || !canEdit) {
      const t = await call(`/api/uploads/${uploadId}/tags`, "PATCH", { tags: f.tags });
      if (!t.ok) return flash(false, "Tags couldn't be saved.");
    }
    setView(null);
    flash(true, "Saved.");
    router.refresh();
  }

  async function remove() {
    const r = await call(`/api/uploads/${uploadId}`, "DELETE", { reason: reason.trim() || null });
    if (!r.ok) return flash(false, "Delete failed - try again.");
    window.location.href = "/home";
  }

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50" aria-label="Moderation">
      {/* Header: what you can see at a glance */}
      <header className="flex flex-wrap items-center gap-2 border-b border-zinc-800 px-4 py-3">
        <span className="grid h-6 w-6 place-items-center rounded-md bg-amber-500/15 text-amber-400" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" /></svg>
        </span>
        <h2 className="text-sm font-semibold text-zinc-100">Moderation</h2>
        <span className="rounded-full border border-zinc-700 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">{roleLabel(role)}</span>
        <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
          hidden ? "bg-red-500/15 text-red-300" : "bg-emerald-500/15 text-emerald-300"}`}>
          {hidden ? "Hidden" : "Visible"}
        </span>
      </header>

      {/* Quick actions */}
      <div className="flex flex-wrap gap-2 px-4 py-3">
        {hidden
          ? <Btn tone="good" onClick={() => toggleHidden(false)} disabled={busy}>↑ Restore</Btn>
          : <Btn onClick={() => open("hide")} active={view === "hide"}>↓ Hide</Btn>}
        <button type="button" ref={triggerRef} onClick={() => open("edit")} aria-haspopup="dialog"
          className="rounded-lg border border-indigo-700/60 bg-indigo-600/15 px-3 py-2 text-xs font-semibold text-indigo-200 transition-colors hover:bg-indigo-600/25">
          {canEdit ? "Edit spot" : "Edit tags"}
        </button>
        {canEdit && <Btn tone="danger" onClick={() => open("delete")} active={view === "delete"}>Delete</Btn>}
        {msg && <span className={`ml-auto self-center text-xs ${msg.ok ? "text-emerald-400" : "text-red-400"}`}>{msg.ok ? "✓ " : "✗ "}{msg.text}</span>}
      </div>

      {/* Hide */}
      {view === "hide" && (
        <div className="space-y-3 border-t border-zinc-800 px-4 py-4">
          <label className="block">
            <span className={LABEL}>Reason <span className="normal-case text-zinc-600">(optional, shown to the spotter)</span></span>
            <input className={INPUT} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={280} placeholder="Under review, duplicate, breaks the rules…" />
          </label>
          <div className="flex gap-2">
            <Btn onClick={() => toggleHidden(true)} disabled={busy}>{busy ? "Hiding…" : "Hide spot"}</Btn>
            <Btn onClick={() => setView(null)}>Cancel</Btn>
          </div>
          <p className="text-xs text-zinc-500">Hidden spots disappear from the site and search; admins can still see them here.</p>
        </div>
      )}

      {/* Edit - opens in a window with the fields sorted into sections */}
      {view === "edit" && createPortal(
        <div className="fixed inset-0 z-[300] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) closeEdit(); }}>
          <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="spot-edit-title" tabIndex={-1}
            className="flex max-h-[100dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-zinc-800 bg-zinc-900 shadow-2xl outline-none sm:max-h-[90vh] sm:rounded-2xl">
            <header className="flex items-center gap-3 border-b border-zinc-800 px-5 py-4">
              <div className="min-w-0 flex-1">
                <h2 id="spot-edit-title" className="text-base font-semibold text-zinc-50">{canEdit ? "Edit spot" : "Edit tags"}</h2>
                <p className="truncate text-xs text-zinc-500">{initial.plateText || "Plate"} · {COUNTRY_META[initial.country]?.name ?? initial.country}{canEdit ? "" : " · moderators can change tags only"}</p>
              </div>
              {dirty && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-300">Unsaved changes</span>}
              <button type="button" onClick={closeEdit} aria-label="Close without saving"
                className="grid h-9 w-9 place-items-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white focus-visible:ring-2 focus-visible:ring-indigo-500/60">
                <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" /></svg>
              </button>
            </header>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">
              {canEdit && (
                <>
                  <Group title="Plate" hint="country, type and number">
                    <PlateEditor canMove value={{ country: f.country, plateType: f.plateType, plateText: f.plateText, plateRegion: f.plateRegion }}
                      onChange={(p) => setF((s) => ({ ...s, ...p }))} />
                  </Group>

                  <Group title="The spot" hint="where it was and what was said">
                    <label className="block"><span className={LABEL}>Location</span>
                      <input className={INPUT} value={f.location} maxLength={120} onChange={(e) => set("location", e.target.value)} placeholder="City or area" /></label>
                    <label className="block"><span className={LABEL}>Description <span className="normal-case text-zinc-600">{f.description.length}/1000</span></span>
                      <textarea className={`${INPUT} h-auto resize-y py-2`} rows={3} maxLength={1000} value={f.description} onChange={(e) => set("description", e.target.value)} /></label>
                  </Group>

                  <Group title="Vehicle" hint="brand, model and looks">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label><span className={LABEL}>Brand</span>
                        <select className={INPUT} value={f.brand} onChange={(e) => setF((s) => ({ ...s, brand: e.target.value, model: "", generation: "" }))}>
                          <option value="">—</option>
                          {f.brand && !brands.some((b) => b.name === f.brand) && <option value={f.brand}>{f.brand}</option>}
                          {brands.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}
                        </select></label>
                      <label><span className={LABEL}>Model</span>
                        <select className={INPUT} value={f.model} disabled={!f.brand} onChange={(e) => setF((s) => ({ ...s, model: e.target.value, generation: "" }))}>
                          <option value="">—</option>
                          {f.model && !models.some((m) => m.name === f.model) && <option value={f.model}>{f.model}</option>}
                          {models.map((m) => <option key={m.id} value={m.name}>{m.name}</option>)}
                        </select></label>
                      <label><span className={LABEL}>Generation</span>
                        <select className={INPUT} value={f.generation} disabled={!f.model} onChange={(e) => set("generation", e.target.value)}>
                          <option value="">—</option>
                          {f.generation && !gens.some((g) => g.name === f.generation) && <option value={f.generation}>{f.generation}</option>}
                          {gens.map((g) => [g.gapBefore ? <option key={"gap" + g.id} disabled>{" "}</option> : null, <option key={g.id} value={g.name}>{g.name}</option>])}
                        </select></label>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label><span className={LABEL}>Trim</span><input className={INPUT} value={f.trim} maxLength={60} onChange={(e) => set("trim", e.target.value)} /></label>
                      <label><span className={LABEL}>Badge</span><input className={INPUT} value={f.badge} maxLength={30} onChange={(e) => set("badge", e.target.value)} /></label>
                      <label><span className={LABEL}>Colour</span><input className={INPUT} value={f.color} maxLength={60} onChange={(e) => set("color", e.target.value)} /></label>
                    </div>
                  </Group>

                  <Group title="Company" hint="optional">
                    <div><span className={LABEL}>Transport company</span>
                      <CompanyPicker value={f.companyId} onChange={(id) => set("companyId", id)} /></div>
                  </Group>
                </>
              )}

              <Group title="Tags" hint="shown on the spot and in search">
                <TagPicker selected={f.tags} onChange={(t) => set("tags", t)} />
              </Group>
            </div>

            <footer className="flex flex-wrap items-center gap-3 border-t border-zinc-800 bg-zinc-900 px-5 py-3">
              <p role="status" aria-live="polite" className={`min-w-0 flex-1 text-xs ${msg ? (msg.ok ? "text-emerald-400" : "text-red-400") : "text-zinc-500"}`}>
                {msg ? `${msg.ok ? "✓ " : "✗ "}${msg.text}` : dirty ? "You have unsaved changes." : "No changes yet."}
              </p>
              <button type="button" onClick={closeEdit}
                className="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-200 transition-colors hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-indigo-500/60">Cancel</button>
              <button type="button" onClick={save} disabled={busy || !dirty}
                className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-300 disabled:cursor-not-allowed disabled:opacity-40">
                {busy ? "Saving…" : "Save changes"}
              </button>
            </footer>
          </div>
        </div>,
        document.body,
      )}

      {/* Delete */}
      {view === "delete" && canEdit && (
        <div className="space-y-3 border-t border-red-900/40 bg-red-950/10 px-4 py-4">
          <p className="text-sm text-red-200">Delete this spot? The photo and its likes and comments go with it. <strong>This can&apos;t be undone.</strong></p>
          <label className="block">
            <span className={LABEL}>Reason <span className="normal-case text-zinc-600">(shown to the spotter)</span></span>
            <textarea className={`${INPUT} h-auto resize-none py-2`} rows={2} maxLength={280} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Duplicate, blurry, breaks the rules…" />
          </label>
          <div className="flex gap-2">
            <Btn tone="danger" onClick={remove} disabled={busy}>{busy ? "Deleting…" : "Delete forever"}</Btn>
            <Btn onClick={() => setView(null)}>Cancel</Btn>
          </div>
        </div>
      )}
    </section>
  );
}
