import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";
import { getSessionUserWithBanCheck } from "@/app/lib/banCheck";
import { consume, blocked, forget, clientIp, tooMany } from "@/app/lib/rateLimit";

async function getUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("pv_session")?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { token },
    select: { expiresAt: true, user: { select: { id: true, numericId: true, username: true } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return session.user;
}

// GET /api/dm - list conversations (last message per partner)
// GET /api/dm?with=<numericId> - messages with a specific user
export async function GET(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const withId = searchParams.get("with");
  const after = Number(searchParams.get("after")) || 0;   // only messages newer than this numericId (used for live updates)

  if (withId) {
    // Conversation with a specific user
    const partner = await prisma.user.findUnique({
      where: { numericId: Number(withId) },
      select: { id: true, numericId: true, username: true, avatarUrl: true },
    });
    if (!partner) return NextResponse.json({ error: "User not found" }, { status: 404 });

    const messages = await (prisma as any).directMessage.findMany({
      where: {
        OR: [
          { senderId: user.id, receiverId: partner.id },
          { senderId: partner.id, receiverId: user.id },
        ],
        ...(after ? { numericId: { gt: after } } : {}),
      },
      orderBy: { createdAt: after ? "asc" : "desc" },
      take: after ? 200 : 100,
      select: {
        id: true,
        numericId: true,
        content: true,
        senderId: true,
        readAt: true,
        createdAt: true,
      },
    }) as { id: string; numericId: number; content: string; senderId: string; readAt: Date | null; createdAt: Date }[];

    if (!after) messages.reverse();   // newest 100, oldest first

    // Mark unread messages as read
    const unreadIds = messages
      .filter((m) => m.senderId === partner.id && !m.readAt)
      .map((m) => m.id);
    if (unreadIds.length > 0) {
      await (prisma as any).directMessage.updateMany({
        where: { id: { in: unreadIds } },
        data: { readAt: new Date() },
      });
    }

    const [iBlocked, theyBlocked] = await Promise.all([
      prisma.userBlock.findFirst({ where: { blockerId: user.id, blockedId: partner.id }, select: { id: true } }),
      prisma.userBlock.findFirst({ where: { blockerId: partner.id, blockedId: user.id }, select: { id: true } }),
    ]);
    return NextResponse.json({ meId: user.id, partner, messages, blockedByMe: !!iBlocked, blockedMe: !!theyBlocked });
  }

  // Inbox: one entry per conversation partner, latest message
  const allMessages = await (prisma as any).directMessage.findMany({
    where: {
      OR: [{ senderId: user.id }, { receiverId: user.id }],
    },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      senderId: true,
      receiverId: true,
      content: true,
      readAt: true,
      createdAt: true,
      sender: { select: { numericId: true, username: true, avatarUrl: true } },
      receiver: { select: { numericId: true, username: true, avatarUrl: true } },
    },
  }) as {
    id: string;
    senderId: string;
    receiverId: string;
    content: string;
    readAt: Date | null;
    createdAt: Date;
    sender: { numericId: number; username: string; avatarUrl: string | null };
    receiver: { numericId: number; username: string; avatarUrl: string | null };
  }[];

  // Build conversation list (dedupe by partner)
  const myBlocks = new Set((await prisma.userBlock.findMany({ where: { blockerId: user.id }, select: { blockedId: true } })).map((b) => b.blockedId));
  const seen = new Set<string>();
  const conversations = [];
  for (const msg of allMessages) {
    const isMe = msg.senderId === user.id;
    const partnerId = isMe ? msg.receiverId : msg.senderId;
    if (myBlocks.has(partnerId)) continue;
    const partner = isMe ? msg.receiver : msg.sender;
    if (!seen.has(partnerId)) {
      seen.add(partnerId);
      const unread = allMessages.filter(
        (m) => m.senderId === partnerId && m.receiverId === user.id && !m.readAt
      ).length;
      conversations.push({
        partner,
        lastMessage: msg.content,
        lastAt: msg.createdAt,
        unread,
      });
    }
  }

  return NextResponse.json({ conversations });
}

// DELETE /api/dm?id=<numericId> - unsend one of your own messages
export async function DELETE(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Invalid message" }, { status: 400 });
  const res = await prisma.directMessage.deleteMany({ where: { numericId: id, senderId: user.id } });
  return NextResponse.json({ ok: res.count > 0 });
}

// POST /api/dm - send a message
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { banError } = await getSessionUserWithBanCheck();
  if (banError) return NextResponse.json({ error: banError }, { status: 403 });
  const wait = consume("dm:" + user.id, 30, 10 * 60_000);
  if (wait) return tooMany(wait, "messages");

  const { toNumericId, content } = await req.json();
  if (!toNumericId || !content?.trim()) {
    return NextResponse.json({ error: "Missing toNumericId or content" }, { status: 400 });
  }
  const trimmed = String(content).trim().slice(0, 2000);
  if (trimmed.length < 1) return NextResponse.json({ error: "Message too short" }, { status: 400 });

  const receiver = await prisma.user.findUnique({
    where: { numericId: Number(toNumericId) },
    select: { id: true, numericId: true, username: true },
  });
  if (!receiver) return NextResponse.json({ error: "User not found" }, { status: 404 });
  if (receiver.id === user.id) return NextResponse.json({ error: "Cannot message yourself" }, { status: 400 });

  const block = await prisma.userBlock.findFirst({
    where: { OR: [{ blockerId: user.id, blockedId: receiver.id }, { blockerId: receiver.id, blockedId: user.id }] },
    select: { blockerId: true },
  });
  if (block) {
    return NextResponse.json(
      { error: block.blockerId === user.id ? "You blocked this person. Unblock them to send a message." : "You can't message this person." },
      { status: 403 },
    );
  }

  const message = await (prisma as any).directMessage.create({
    data: { senderId: user.id, receiverId: receiver.id, content: trimmed },
    select: { id: true, numericId: true, content: true, senderId: true, readAt: true, createdAt: true },
  }) as { id: string; numericId: number; content: string; senderId: string; readAt: Date | null; createdAt: Date };

  // DM notification
  await prisma.notification.create({
    data: {
      userId: receiver.id,
      type: "DM",
      title: `@${user.username} sent you a message`,
      message: trimmed.slice(0, 80) + (trimmed.length > 80 ? "…" : ""),
      url: `/messages?with=${user.numericId}`,
    },
  });

  return NextResponse.json({ message }, { status: 201 });
}
