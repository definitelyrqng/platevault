"use client";
import { useEffect, useRef, useState } from "react";

const SNOW_KEY = "pv-snow";            // "1" = on, "0" = off (the visitor's choice, kept in this browser)
const GREETING_KEY = "pv-xmas-2026";   // greeting closed

/** Local dates: the snow switch is offered from 18 December to 1 January, the greeting shows on 24-26 December. */
function season() {
  const d = new Date(), m = d.getMonth(), day = d.getDate();
  return {
    snow: (m === 11 && day >= 18) || (m === 0 && day <= 1),
    greeting: m === 11 && day >= 24 && day <= 26,
  };
}

/** Falling snow on a canvas. Returns a stop function. No library, pauses with the tab, light on phones. */
function startSnow(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let W = 0, H = 0;
  const resize = () => { W = canvas.width = window.innerWidth * dpr; H = canvas.height = window.innerHeight * dpr; };
  resize();
  window.addEventListener("resize", resize);
  const count = Math.round(Math.min(150, Math.max(50, window.innerWidth / 9)));
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  const flakes = Array.from({ length: count }, () => ({
    x: rnd(0, W), y: rnd(0, H), r: rnd(1.2, 3.6) * dpr, v: rnd(0.6, 1.8) * dpr, s: rnd(0, 6.28), sw: rnd(0.4, 1.1) * dpr, o: rnd(0.45, 0.95),
  }));
  let raf = 0, last = performance.now();
  const step = (now: number) => {
    const dt = Math.min(3, Math.max(0.2, (now - last) / 16.67)); last = now;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#fff";
    for (const f of flakes) {
      f.y += f.v * dt; f.s += 0.012 * dt; f.x += Math.sin(f.s) * f.sw * dt * 0.6;
      if (f.y > H + 8) { f.y = -8; f.x = rnd(0, W); }
      if (f.x > W + 8) f.x = -8; else if (f.x < -8) f.x = W + 8;
      ctx.globalAlpha = f.o;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.28); ctx.fill();
    }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); ctx.clearRect(0, 0, W, H); };
}

/** Christmas 2026: a short greeting from the founder and a snow switch (on by default, remembered, off for reduced-motion visitors). */
export default function ChristmasMode() {
  const [on, setOn] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [greet, setGreet] = useState(false);
  const [snowSeason, setSnowSeason] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const s = season();
    setSnowSeason(s.snow);
    let saved: string | null = null, closed = false;
    try { saved = localStorage.getItem(SNOW_KEY); closed = !!localStorage.getItem(GREETING_KEY); } catch {}
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    setOn(s.snow && (saved ? saved === "1" : !reduced));
    setGreet(s.greeting && !closed);
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!on || !canvasRef.current) return;
    return startSnow(canvasRef.current);
  }, [on, mounted]);

  function toggle() {
    const next = !on;
    setOn(next);
    try { localStorage.setItem(SNOW_KEY, next ? "1" : "0"); } catch {}
  }
  function closeGreeting() {
    setGreet(false);
    try { localStorage.setItem(GREETING_KEY, "1"); } catch {}
  }

  if (!mounted) return null;
  return (
    <>
      {greet && (
        <div className="relative z-50 border-b border-emerald-900/60 bg-gradient-to-r from-red-950 via-zinc-900 to-emerald-950">
          <div className="relative mx-auto flex max-w-6xl items-center justify-center px-12 py-2 sm:px-14">
            <p className="min-w-0 text-center text-[13px] leading-snug text-zinc-200">
              <span className="mr-2 rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Merry Christmas</span>
              Thank you for spotting with us this year. Happy holidays and see you on the road in 2027! <span className="text-zinc-400">- the founder</span> 🎄
            </p>
            <button onClick={closeGreeting} aria-label="Close greeting"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white sm:right-5">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" /></svg>
            </button>
          </div>
        </div>
      )}
      {on && <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 z-[60] h-full w-full" />}
      {snowSeason && (
        <button onClick={toggle} aria-pressed={on} aria-label={on ? "Turn snow off" : "Turn snow on"} title={on ? "Turn snow off" : "Turn snow on"}
          className="fixed bottom-[4.75rem] left-3 z-40 inline-flex items-center gap-1.5 rounded-full border border-zinc-700/80 bg-zinc-900/90 px-3 py-1.5 text-xs font-medium text-zinc-200 shadow-lg backdrop-blur transition-colors hover:border-zinc-500 hover:text-white md:bottom-4">
          <span aria-hidden>{on ? "❄️" : "☃️"}</span> Snow {on ? "on" : "off"}
        </button>
      )}
    </>
  );
}
