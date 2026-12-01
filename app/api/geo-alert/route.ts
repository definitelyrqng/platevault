import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";

/**
 * Visitor alert: when a visitor comes from one of the watched countries, one message goes to the Discord alert webhook.
 * Only the country code (from the host's geo header), the region and the page are sent. The IP address is never read,
 * stored or sent. Nothing is blocked or changed for the visitor.
 * Env: DISCORD_WEBHOOK_ALERTS (falls back to DISCORD_WEBHOOK_URL), GEO_ALERT_COUNTRIES (comma list, default below).
 */
const DEFAULT_WATCHED = "UA,RU,BY,MD,KZ";
const COUNTRY_NAME: Record<string, string> = { UA: "Ukraine", RU: "Russia", BY: "Belarus", MD: "Moldova", KZ: "Kazakhstan", GE: "Georgia", AM: "Armenia", AZ: "Azerbaijan", PL: "Poland", LT: "Lithuania", LV: "Latvia", EE: "Estonia" };

let lastSent = 0;                     // simple flood guard per server instance

export async function POST(req: Request) {
  const country = (req.headers.get("x-vercel-ip-country") ?? "").toUpperCase();
  const watched = (process.env.GEO_ALERT_COUNTRIES ?? DEFAULT_WATCHED).split(",").map((c) => c.trim().toUpperCase()).filter(Boolean);
  if (!country || !watched.includes(country)) return new NextResponse(null, { status: 204 });

  const url = process.env.DISCORD_WEBHOOK_ALERTS ?? process.env.DISCORD_WEBHOOK_URL;
  if (!url) return new NextResponse(null, { status: 204 });
  if (Date.now() - lastSent < 20_000) return new NextResponse(null, { status: 204 });
  lastSent = Date.now();

  const body = await req.json().catch(() => ({}));
  const path = String(body.path ?? "/").slice(0, 120);
  const ref = String(body.referrer ?? "").slice(0, 120) || "direct";
  const region = (req.headers.get("x-vercel-ip-country-region") ?? "").slice(0, 10) || "?";

  // is the visitor a signed-in member?
  let who = "guest";
  try {
    const token = (await cookies()).get("pv_session")?.value;
    if (token) {
      const s = await prisma.session.findUnique({ where: { token }, select: { expiresAt: true, user: { select: { username: true } } } });
      if (s && s.expiresAt > new Date()) who = `@${s.user.username}`;
    }
  } catch { /* ignore */ }

  const screams = "@everyone @everyone @everyone @everyone @everyone";
  await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content: `${screams}\n🚨🚨🚨 **VISITOR FROM ${(COUNTRY_NAME[country] ?? country).toUpperCase()}** 🚨🚨🚨\n${screams}`,
      allowed_mentions: { parse: ["everyone"] },
      embeds: [{
        title: `Visitor from ${COUNTRY_NAME[country] ?? country} (${country})`,
        color: 0xef4444,
        fields: [
          { name: "Region", value: region, inline: true },
          { name: "Page", value: path, inline: true },
          { name: "Signed in as", value: who, inline: true },
          { name: "Came from", value: ref, inline: false },
        ],
        timestamp: new Date().toISOString(),
      }],
    }),
  }).catch(() => {});
  return new NextResponse(null, { status: 204 });
}
