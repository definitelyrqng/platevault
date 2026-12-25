import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";

async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("pv_session")?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { token },
    select: { expiresAt: true, user: { select: { id: true } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return session.user;
}

const PAGE = 30;

// GET - notifications for the current user.
//   ?unread=true   only unread ones          ?count=1   only the unread number (cheap, used by the bell)
//   ?cursor=<id>   the next page after that id (newest first)
//   ?after=<iso>   only ones newer than this time (live refresh)
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const unreadCount = await prisma.notification.count({ where: { userId: user.id, readAt: null } });
  if (searchParams.get("count") === "1") return NextResponse.json({ unreadCount });

  const unreadOnly = searchParams.get("unread") === "true";
  const cursor = searchParams.get("cursor");
  const after = searchParams.get("after");
  const afterDate = after ? new Date(after) : null;

  const rows = await prisma.notification.findMany({
    where: {
      userId: user.id,
      ...(unreadOnly ? { readAt: null } : {}),
      ...(afterDate && !isNaN(afterDate.getTime()) ? { createdAt: { gt: afterDate } } : {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: PAGE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: { id: true, type: true, title: true, message: true, url: true, readAt: true, createdAt: true },
  });
  const hasMore = rows.length > PAGE;
  const notifications = hasMore ? rows.slice(0, PAGE) : rows;

  return NextResponse.json({ notifications, unreadCount, hasMore, nextCursor: hasMore ? notifications[notifications.length - 1].id : null });
}

// PATCH - no body: mark everything read.   { ids: [...], read: true|false }: mark those read or unread.
export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { ids?: unknown; read?: unknown };
  const ids = Array.isArray(body.ids) ? body.ids.filter((x): x is string => typeof x === "string").slice(0, 100) : null;
  if (ids) {
    await prisma.notification.updateMany({
      where: { userId: user.id, id: { in: ids } },
      data: { readAt: body.read === false ? null : new Date() },
    });
  } else {
    await prisma.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  }
  const unreadCount = await prisma.notification.count({ where: { userId: user.id, readAt: null } });
  return NextResponse.json({ ok: true, unreadCount });
}

// DELETE - ?id=<id> removes one, ?read=1 clears all the read ones
export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (id) await prisma.notification.deleteMany({ where: { id, userId: user.id } });
  else if (searchParams.get("read") === "1") await prisma.notification.deleteMany({ where: { userId: user.id, readAt: { not: null } } });
  else return NextResponse.json({ error: "Nothing to delete" }, { status: 400 });

  const unreadCount = await prisma.notification.count({ where: { userId: user.id, readAt: null } });
  return NextResponse.json({ ok: true, unreadCount });
}
