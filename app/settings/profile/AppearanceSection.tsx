"use client";

import { useTheme } from "@/app/components/ThemeProvider";
import { Card } from "./ui";

// fixed colours: the little previews must not change with the current theme
const THEMES = [
  { id: "dark",  label: "Dark",  page: "#09090b", card: "#18181b", line: "#3f3f46" },
  { id: "light", label: "Light", page: "#faf8f4", card: "#ffffff", line: "#d6d3cb" },
] as const;

export default function AppearanceSection() {
  const { theme, toggle } = useTheme();

  return (
    <Card title="Theme" description="Saved on this device.">
      <div className="grid gap-4 sm:grid-cols-2">
        {THEMES.map((t) => {
          const active = theme === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={active}
              onClick={() => { if (!active) toggle(); }}
              className={`overflow-hidden rounded-xl border-2 text-left transition-colors ${active ? "border-indigo-500" : "border-zinc-800 hover:border-zinc-600"}`}
            >
              <span aria-hidden className="block p-4" style={{ background: t.page }}>
                <span className="block h-2.5 w-1/3 rounded-full bg-indigo-500" />
                <span className="mt-3 grid grid-cols-3 gap-2">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="block rounded-md p-2" style={{ background: t.card, border: `1px solid ${t.line}` }}>
                      <span className="block h-8 rounded" style={{ background: t.line }} />
                      <span className="mt-2 block h-1.5 w-3/4 rounded-full" style={{ background: t.line }} />
                    </span>
                  ))}
                </span>
              </span>
              <span className="flex items-center justify-between px-4 py-3 text-sm font-semibold text-zinc-100">
                {t.label}
                {active && <span className="text-indigo-500">✓</span>}
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
