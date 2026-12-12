import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/session";
import { getActiveSurvey } from "@/app/lib/survey";
import { consume, tooMany } from "@/app/lib/rateLimit";

export const dynamic = "force-dynamic";

export async function GET() {
  const me = await getSessionUser();
  return NextResponse.json({ survey: await getActiveSurvey(me?.id), loggedIn: Boolean(me) });
}

/** POST { surveyId, optionId } - one vote per account; a vote can be changed while the survey is open */
export async function POST(req: Request) {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "Log in to vote" }, { status: 401 });
  const wait = consume(`survey:${me.id}`, 30, 10 * 60_000);
  if (wait) return tooMany(wait, "votes");
  const b = await req.json().catch(() => ({}));
  const option = await prisma.surveyOption.findUnique({
    where: { id: String(b.optionId ?? "") },
    select: { id: true, surveyId: true, survey: { select: { active: true } } },
  });
  if (!option || option.surveyId !== b.surveyId || !option.survey.active) {
    return NextResponse.json({ error: "This question is closed" }, { status: 400 });
  }
  await prisma.surveyVote.upsert({
    where: { surveyId_userId: { surveyId: option.surveyId, userId: me.id } },
    update: { optionId: option.id },
    create: { surveyId: option.surveyId, optionId: option.id, userId: me.id },
  });
  return NextResponse.json({ survey: await getActiveSurvey(me.id) });
}
