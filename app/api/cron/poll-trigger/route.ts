import { NextRequest, NextResponse } from "next/server";
import { runPollTrigger } from "@/app/lib/pollTrigger";

export async function POST(req: NextRequest) {
  // Protect with CRON_SECRET (Vercel sets Authorization: Bearer <secret>)
  const auth = req.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  const force = req.nextUrl.searchParams.get("force") === "1" && process.env.NODE_ENV !== "production";

  if (secret && auth !== `Bearer ${secret}` && !force) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const r = await runPollTrigger(force);
  if (r.skipped) return NextResponse.json({ message: "Not the last day of the month - skipping." });
  return NextResponse.json({ ok: true, monthlyPolls: r.monthlyPolls, yearlyPolls: r.yearlyPolls });
}
