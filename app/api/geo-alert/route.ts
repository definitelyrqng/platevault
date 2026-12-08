import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";
import { botLikelihood } from "@/app/lib/botScore";

/**
 * Visitor alert: every visit sends one message to the Discord alert webhook. Logged-out visitors ping @everyone (loudly
 * for the watched countries); logged-in members are posted silently with their username.
 * Sent: IP address, country and region, page, referring site and a bot-likelihood guess. Nothing is stored in the
 * database, and nothing is blocked or changed for the visitor. The privacy page (§9–§12) describes this.
 * Env: DISCORD_WEBHOOK_ALERTS (falls back to DISCORD_WEBHOOK_URL), GEO_ALERT_COUNTRIES (loud countries, comma list).
 */
const DEFAULT_WATCHED = "UA,RU,BY,MD,KZ";

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const countryName = (code: string) => { try { return regionNames.of(code) ?? code; } catch { return code; } };

const lastSent = { guest: 0, member: 0 };   // simple flood guard per server instance (Discord limits webhooks)

/** The username behind this request's session, or null for a logged-out visitor. */
async function memberName() {
  const token = (await cookies()).get("pv_session")?.value;
  if (!token) return null;
  const s = await prisma.session.findUnique({ where: { token }, select: { expiresAt: true, user: { select: { username: true } } } });
  return s && s.expiresAt > new Date() ? s.user.username : null;
}

/** The visitor's address as reported by the proxies in front of the app. */
const clientIp = (h: Headers) =>
  (h.get("cf-connecting-ip") ?? h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "").trim().slice(0, 45) || "?";

export async function POST(req: Request) {
  const done = () => new NextResponse(null, { status: 204 });
  const country = (req.headers.get("cf-ipcountry") ?? req.headers.get("x-vercel-ip-country") ?? "").toUpperCase();   // only set on the live host, so local runs stay quiet
  if (!country) return done();
  if (/bot|crawl|spider|slurp|lighthouse|preview/i.test(req.headers.get("user-agent") ?? "")) return done();

  const url = process.env.DISCORD_WEBHOOK_ALERTS ?? process.env.DISCORD_WEBHOOK_URL;
  if (!url) return done();
  const member = await memberName().catch(() => null);
  const kind = member ? "member" : "guest";
  if (Date.now() - lastSent[kind] < 3_000) return done();
  lastSent[kind] = Date.now();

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

  const content = member
    ? `👤 Member @${member} visited from ${name}`
    : loud
      ? `${screams}\n🚨🚨🚨 **VISITOR FROM ${name.toUpperCase()}** 🚨🚨🚨 (bot ${bot.range})\n${screams}`
      : `@everyone 👀 Logged-out visitor from ${name} · 🤖 bot ${bot.range}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content,
      allowed_mentions: { parse: member ? [] : ["everyone"] },     // members never ping
      embeds: [{
        title: member ? `@${member} · ${name} (${country})` : `Visitor from ${name} (${country})`,
        color: member ? 0x71717a : loud ? 0xef4444 : 0x6366f1,
        fields: [
          { name: "IP", value: clientIp(req.headers), inline: true },
          { name: "Region", value: region, inline: true },
          { name: "Page", value: path, inline: true },
          { name: "Came from", value: ref, inline: false },
          { name: "🤖 Bot likeliness", value: `**${bot.range}**\n${bot.reasons.join(", ")}`, inline: false },
        ],
        timestamp: new Date().toISOString(),
      }],
    }),
  }).catch(() => null);
  if (!res?.ok) console.error("[visit alert] Discord did not accept the message:", res?.status ?? "no response");
  return done();
}
