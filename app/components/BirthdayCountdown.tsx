"use client";
import { useEffect, useRef, useState } from "react";

/** 12 December 2026, 00:00 CET (UTC+1) = 11 December 23:00 UTC. Everyone sees the countdown in their own time. */
const START = Date.UTC(2026, 11, 11, 23, 0, 0);
/** Celebration pill stays until the end of 12 December CET. */
const END = Date.UTC(2026, 11, 12, 23, 0, 0);
const SEEN_KEY = "pv-bday-2026-card";

const pad = (n: number) => String(n).padStart(2, "0");

function format(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${d > 0 ? `${d}d ` : ""}${pad(h)}:${pad(m)}:${pad(s % 60)}`;
}

/** A few seconds of confetti: two cannons from the bottom corners plus a shower from the top. No library, no network. */
function confetti(canvas: HTMLCanvasElement, onDone: () => void) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return onDone();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = (canvas.width = window.innerWidth * dpr);
  const H = (canvas.height = window.innerHeight * dpr);
  const colors = ["#34d399", "#60a5fa", "#fbbf24", "#f472b6", "#a78bfa", "#fb923c", "#f8fafc"];
  type P = { x: number; y: number; vx: number; vy: number; w: number; h: number; a: number; va: number; c: string; life: number };
  const parts: P[] = [];
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  const make = (x: number, y: number, vx: number, vy: number, life: number): P => ({
    x, y, vx, vy, w: rnd(6, 11) * dpr, h: rnd(3, 6) * dpr, a: rnd(0, 6.28), va: rnd(-0.3, 0.3), c: colors[Math.floor(Math.random() * colors.length)], life,
  });
  // cannons from both bottom corners
  for (let i = 0; i < 200; i++) {
    const sp = rnd(16, 34) * dpr;
    const ang = rnd(-1.35, -0.8);   // up and towards the middle
    parts.push(make(0, H, Math.cos(ang) * sp, Math.sin(ang) * sp, rnd(150, 230)));
    parts.push(make(W, H, -Math.cos(ang) * sp, Math.sin(ang) * sp, rnd(150, 230)));
  }
  // one big burst from the middle of the screen
  for (let i = 0; i < 220; i++) {
    const a = rnd(0, 6.28), sp = rnd(6, 26) * dpr;
    parts.push(make(W / 2, H * 0.42, Math.cos(a) * sp, Math.sin(a) * sp - 6 * dpr, rnd(120, 220)));
  }
  // slow shower from the top, a little later
  const t0 = performance.now();
  let last = t0;
  let rained = 0;
  let raf = 0;
  const step = (nowMs: number) => {
    const t = nowMs - t0;
    const dt = Math.min(3, Math.max(0.2, (nowMs - last) / 16.67));   // frames' worth of time: same speed on slow and fast screens
    last = nowMs;
    if (t > 600 && t < 4200 && rained < 260) {
      for (let i = 0; i < 5; i++, rained++) parts.push(make(rnd(0, W), -20 * dpr, rnd(-2, 2) * dpr, rnd(2, 6) * dpr, rnd(160, 240)));
    }
    ctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.vy += 0.55 * dpr * dt;                       // gravity
      p.vx *= Math.pow(0.985, dt); p.vy *= Math.pow(0.985, dt);   // air drag
      p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; p.life -= dt;
      if (p.life <= 0 || p.y > H + 40) { parts.splice(i, 1); continue; }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      ctx.globalAlpha = Math.min(1, p.life / 40);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if ((parts.length || t < 4300) && t < 11000) raf = requestAnimationFrame(step); else onDone();
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}

/**
 * Small countdown pill (bottom right) until the founder's birthday, then a "Happy birthday" pill for the day,
 * with confetti once per visitor. Time is the visitor's own clock against a fixed moment, so it is right everywhere.
 */
export default function BirthdayCountdown() {
  const [now, setNow] = useState<number | null>(null);
  // ?bday=soon (90 s before) or ?bday=live (birthday) previews the two states; it changes nothing for anyone else
  const [shift, setShift] = useState(0);
  const [burst, setBurst] = useState(false);
  const [card, setCard] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fired = useRef(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("bday");
    const sh = q === "soon" ? START - 90_000 - Date.now() : q === "live" ? START + 1000 - Date.now() : 0;
    setShift(sh);
    setNow(Date.now() + sh);
    const id = setInterval(() => setNow(Date.now() + sh), 1000);
    return () => clearInterval(id);
  }, []);

  const live = now !== null && now >= START && now < END;

  // confetti the first time this visitor is here during the birthday (live at midnight, or when they arrive later that day)
  useEffect(() => {
    if (!live || fired.current) return;
    fired.current = true;
    if (!shift) { try { if (localStorage.getItem(SEEN_KEY)) return; localStorage.setItem(SEEN_KEY, "1"); } catch {} }
    setCard(true);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    setBurst(true);
  }, [live, shift]);

  useEffect(() => {
    if (!burst || !canvasRef.current) return;
    return confetti(canvasRef.current, () => setBurst(false));
  }, [burst]);

  // Esc closes the thank-you card
  useEffect(() => {
    if (!card) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setCard(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card]);

  if (now === null || now >= END) return null;
  // more than 3 days away: stay out of the way
  if (now < START - 3 * 86_400_000) return null;

  return (
    <>
      {burst && <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 z-[100] h-full w-full" />}
      {card && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => setCard(false)}>
          <div role="dialog" aria-label="Thank you" onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-zinc-800 bg-zinc-900 p-7 text-center shadow-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-indigo-400">12 December</p>
            <h2 className="mt-2 text-3xl font-semibold text-zinc-50">It&apos;s my birthday!</h2>
            <p className="mt-4 text-[15px] leading-relaxed text-zinc-300">
              Thank you for being part of PlateVault. Every spot you upload, every like and every comment is the best present I could ask for.
              This place only exists because of you. Here&apos;s to a lot more plates together.
            </p>
            <p className="mt-4 text-sm text-zinc-400">- the founder</p>
            <button type="button" onClick={() => setCard(false)}
              className="mt-6 rounded-full bg-indigo-500 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-400">
              Happy birthday!
            </button>
          </div>
        </div>
      )}
      <div className="pointer-events-none fixed bottom-[4.75rem] right-3 z-40 md:bottom-4" role="status">
        <span onClick={() => { if (live) { setCard(true); if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) setBurst(true); } }}
          className={`pointer-events-auto inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/90 px-3 py-1 font-mono text-[11px] text-zinc-400 ${live ? "cursor-pointer" : ""}`}>
          {live ? (
            <span className="text-indigo-400">Happy birthday to the founder</span>
          ) : (
            <>Founder&apos;s birthday in <span className="tabular-nums text-zinc-200">{format(START - now)}</span></>
          )}
        </span>
      </div>
    </>
  );
}
