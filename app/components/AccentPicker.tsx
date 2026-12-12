"use client";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "./ThemeProvider";

// same hues as --ah in globals.css
const ACCENTS = [
  { id: "green",  label: "Green",  color: "oklch(0.62 0.15 158)" },
  { id: "blue",   label: "Plate blue", color: "oklch(0.62 0.15 262)" },
  { id: "violet", label: "Violet", color: "oklch(0.62 0.15 292)" },
  { id: "rose",   label: "Rose",   color: "oklch(0.64 0.17 12)" },
  { id: "orange", label: "Orange", color: "oklch(0.68 0.16 52)" },
  { id: "amber",  label: "Amber",  color: "oklch(0.76 0.15 85)" },
  { id: "teal",   label: "Teal",   color: "oklch(0.66 0.12 195)" },
];

/** Small colour dot in the header; opens a row of accent colours (saved on this device). */
export default function AccentPicker() {
  const { accent, setAccent } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  const current = ACCENTS.find((a) => a.id === accent) ?? ACCENTS[0];

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-label="Change accent colour" aria-expanded={open}
        className="grid h-9 w-9 place-items-center rounded-xl border border-zinc-800 bg-zinc-900/40 transition-colors hover:border-indigo-800/60">
        <span className="h-4 w-4 rounded-full ring-2 ring-zinc-700" style={{ background: current.color }} />
      </button>
      {open && (
        <div role="radiogroup" aria-label="Accent colour"
          className="absolute right-0 top-11 z-50 flex gap-2 rounded-xl border border-zinc-800 bg-zinc-900 p-2.5 shadow-xl">
          {ACCENTS.map((a) => (
            <button key={a.id} role="radio" aria-checked={accent === a.id} aria-label={a.label} title={a.label}
              onClick={() => { setAccent(a.id); setOpen(false); }}
              className={`h-6 w-6 rounded-full transition ${accent === a.id ? "ring-2 ring-zinc-100 ring-offset-2 ring-offset-zinc-900" : "hover:scale-110"}`}
              style={{ background: a.color }} />
          ))}
        </div>
      )}
    </div>
  );
}
