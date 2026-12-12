import { prisma } from "@/app/lib/prisma";

export type SurveyView = {
  id: string;
  question: string;
  options: { id: string; label: string; votes: number }[];
  total: number;
  myVote: string | null;
};

/** The open survey (newest if several), with counts and what this user picked. Null when none is open. */
export async function getActiveSurvey(userId?: string | null): Promise<SurveyView | null> {
  try {
    const s = await prisma.survey.findFirst({
      where: { active: true },
      orderBy: { createdAt: "desc" },
      include: { options: { orderBy: { sort: "asc" }, include: { _count: { select: { votes: true } } } } },
    });
    if (!s) return null;
    const mine = userId ? await prisma.surveyVote.findUnique({ where: { surveyId_userId: { surveyId: s.id, userId } }, select: { optionId: true } }) : null;
    const options = s.options.map((o) => ({ id: o.id, label: o.label, votes: o._count.votes }));
    return { id: s.id, question: s.question, options, total: options.reduce((n, o) => n + o.votes, 0), myVote: mine?.optionId ?? null };
  } catch {
    return null;
  }
}
