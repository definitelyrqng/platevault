import { NextResponse } from "next/server";

/**
 * Small in-memory rate limiter. The site runs as one long-lived server, so counters live in this process
 * (they reset on a redeploy, which is fine for abuse protection).
 *
 *   const wait = consume("signup:" + clientIp(req), 10, 60 * 60_000);   // 0 = allowed, otherwise seconds to wait
 *   if (wait) return tooMany(wait);
 */

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
let lastSweep = 0;

function sweep(now: number) {
  if (now - lastSweep < 60_000 && buckets.size < 50_000) return;
  lastSweep = now;
  for (const [key, b] of buckets) if (b.resetAt <= now) buckets.delete(key);
  if (buckets.size > 100_000) buckets.clear();   // a flood of unique keys must not eat the memory
}

/** Count one attempt. Returns 0 when it is allowed, otherwise the seconds until the window ends. */
export function consume(key: string, limit: number, windowMs: number): number {
  const now = Date.now();
  sweep(now);
  let b = buckets.get(key);
  if (!b || b.resetAt <= now) { b = { count: 0, resetAt: now + windowMs }; buckets.set(key, b); }
  if (b.count >= limit) return Math.max(1, Math.ceil((b.resetAt - now) / 1000));
  b.count += 1;
  return 0;
}

/** Without counting: seconds to wait if the key is already over `limit`, otherwise 0. */
export function blocked(key: string, limit: number): number {
  const b = buckets.get(key);
  const now = Date.now();
  return b && b.resetAt > now && b.count >= limit ? Math.max(1, Math.ceil((b.resetAt - now) / 1000)) : 0;
}

export function forget(key: string) { buckets.delete(key); }

/** The visitor's address: Cloudflare puts it in cf-connecting-ip. */
export function clientIp(req: Request): string {
  const h = req.headers;
  return (h.get("cf-connecting-ip") ?? h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "").trim().slice(0, 45) || "unknown";
}

export function tooMany(seconds: number, what = "attempts") {
  const mins = Math.ceil(seconds / 60);
  return NextResponse.json(
    { error: `Too many ${what}. Try again in ${mins <= 1 ? "a minute" : mins + " minutes"}.` },
    { status: 429, headers: { "Retry-After": String(seconds) } },
  );
}
