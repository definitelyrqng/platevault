import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/session";
import { getActiveSurvey } from "@/app/lib/survey";

export const dynamic = "force-dynamic";

/** POST { question, options: string[] } starts a new survey (closing any open one); POST { close: true } closes it. Super admin only. */
export async function POST(req: Request) {
  const me = await getSessionUser();
  if (!me || me.role !== "SUPERADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const b = await req.json().catch(() => ({}));

  if (b.close) {
    await prisma.survey.updateMany({ where: { active: true }, data: { active: false, closedAt: new Date() } });
    return NextResponse.json({ survey: null });
  }

  const question = String(b.question ?? "").trim().slice(0, 200);
  const options: string[] = [...new Set((Array.isArray(b.options) ? b.options : []).map((o: unknown) => String(o ?? "").trim().slice(0, 80)).filter(Boolean))] as string[];
  if (!question) return NextResponse.json({ error: "Write the question" }, { status: 400 });
  if (options.length < 2 || options.length > 12) return NextResponse.json({ error: "Give 2 to 12 answers" }, { status: 400 });

  await prisma.$transaction([
    prisma.survey.updateMany({ where: { active: true }, data: { active: false, closedAt: new Date() } }),
    prisma.survey.create({ data: { question, options: { create: options.map((label, sort) => ({ label, sort })) } } }),
  ]);
  return NextResponse.json({ survey: await getActiveSurvey(me.id) });
}
