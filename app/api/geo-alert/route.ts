import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";
import { botLikelihood } from "@/app/lib/botScore";

/**
 * Visitor alert: every visit by someone who is not logged in sends one message to the Discord alert webhook.
 * Visitors from the watched countries get the loud version. Logged-in members never trigger it.
 * Only the country code (from the host's geo header), the region, the page, the referring site and a bot-likelihood
 * guess are sent.
 * The IP address is never read, stored or sent. Nothing is blocked or changed for the visitor.
 * Env: DISCORD_WEBHOOK_ALERTS (falls back to DISCORD_WEBHOOK_URL), GEO_ALERT_COUNTRIES (loud countries, comma list).
 */
const DEFAULT_WATCHED = "UA,RU,BY,MD,KZ";

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const countryName = (code: string) => { try { return regionNames.of(code) ?? code; } catch { return code; } };

let lastSent = 0;                     // simple flood guard per server instance (Discord limits webhooks)

async function isMember() {
  const token = (await cookies()).get("pv_session")?.value;
  if (!token) return false;
  const s = await prisma.session.findUnique({ where: { token }, select: { expiresAt: true } });
  return !!s && s.expiresAt > new Date();
}

export async function POST(req: Request) {
  const done = () => new NextResponse(null, { status: 204 });
  const country = (req.headers.get("x-vercel-ip-country") ?? "").toUpperCase();   // only set on the live host, so local runs stay quiet
  if (!country) return done();
  if (/bot|crawl|spider|slurp|lighthouse|preview/i.test(req.headers.get("user-agent") ?? "")) return done();

  const url = process.env.DISCORD_WEBHOOK_ALERTS ?? process.env.DISCORD_WEBHOOK_URL;
  if (!url) return done();
  if (await isMember().catch(() => false)) return done();
  if (Date.now() - lastSent < 3_000) return done();
  lastSent = Date.now();

  const body = await req.json().catch(() => ({}));
  const path = String(body.path ?? "/").slice(0, 120);
  const ref = String(body.referrer ?? "").slice(0, 120) || "direct";
  const region = (req.headers.get("x-vercel-ip-country-region") ?? "").slice(0, 10) || "?";

  const loud = (process.env.GEO_ALERT_COUNTRIES ?? DEFAULT_WATCHED).split(",").map((c) => c.trim().toUpperCase()).includes(country);
  const name = countryName(country);
  const bot = botLikelihood({
    automated: body.automated === true,
    headless: /headless|phantom|puppeteer|playwright|selenium|vercel-screenshot/i.test(req.headers.get("user-agent") ?? ""),
    noLanguage: body.noLanguage === true || !req.headers.get("accept-language"),
    oddScreen: body.oddScreen === true,
    interacted: body.interacted === true,
    seconds: Number(body.seconds) || 0,
    referrer: ref === "direct" ? "" : ref,
  });
  const screams = "@everyone @everyone @everyone @everyone @everyone";

  await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content: loud ? `${screams}\n🚨🚨🚨 **VISITOR FROM ${name.toUpperCase()}** 🚨🚨🚨 (bot ${bot.range})\n${screams}` : `@everyone 👀 Logged-out visitor from ${name} · 🤖 bot ${bot.range}`,
      allowed_mentions: { parse: ["everyone"] },
      embeds: [{
        title: `Visitor from ${name} (${country})`,
        color: loud ? 0xef4444 : 0x6366f1,
        fields: [
          { name: "Region", value: region, inline: true },
          { name: "Page", value: path, inline: true },
          { name: "Came from", value: ref, inline: false },
          { name: "🤖 Bot likeliness", value: `**${bot.range}**\n${bot.reasons.join(", ")}`, inline: false },
        ],
        timestamp: new Date().toISOString(),
      }],
    }),
  }).catch(() => {});
  return done();
}
