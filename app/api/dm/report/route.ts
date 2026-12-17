import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";
import { sendMessageReport } from "@/app/lib/discord";
import { consume, tooMany } from "@/app/lib/rateLimit";

async function getUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("pv_session")?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { token },
    select: { expiresAt: true, user: { select: { id: true, username: true } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return session.user;
}

/** POST { messageNumericId, reason? } - report a private message you received. Moderators see the text. */
export async function POST(req: Request) {
  const me = await getUser();
  if (!me) return NextResponse.json({ error: "Sign in to report." }, { status: 401 });
  const wait = consume("dmreport:" + me.id, 20, 60 * 60_000);
  if (wait) return tooMany(wait, "reports");

  const body = await req.json().catch(() => ({}));
  const id = Number(body.messageNumericId);
  const reason = String(body.reason ?? "").trim().slice(0, 300);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Invalid message." }, { status: 400 });

  // you can only report messages that were sent to you
  const msg = await prisma.directMessage.findFirst({
    where: { numericId: id, receiverId: me.id },
    select: { content: true, senderId: true, sender: { select: { username: true } } },
  });
  if (!msg) return NextResponse.json({ error: "Message not found." }, { status: 404 });

  await prisma.messageReport.create({
    data: { reporterId: me.id, reportedUserId: msg.senderId, content: msg.content, reason },
  });
  await sendMessageReport({ reporterUsername: me.username, reportedUsername: msg.sender.username, content: msg.content, reason });
  return NextResponse.json({ ok: true });
}
