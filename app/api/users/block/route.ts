import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";

async function getUser() {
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

async function targetOf(req: Request) {
  const body = await req.json().catch(() => ({}));
  const n = Number(body.numericId);
  if (!Number.isInteger(n)) return null;
  return prisma.user.findUnique({ where: { numericId: n }, select: { id: true } });
}

/** POST { numericId } - block a member: neither of you can message the other. */
export async function POST(req: Request) {
  const me = await getUser();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const target = await targetOf(req);
  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });
  if (target.id === me.id) return NextResponse.json({ error: "You cannot block yourself" }, { status: 400 });
  await prisma.userBlock.upsert({
    where: { blockerId_blockedId: { blockerId: me.id, blockedId: target.id } },
    create: { blockerId: me.id, blockedId: target.id },
    update: {},
  });
  return NextResponse.json({ ok: true, blocked: true });
}

/** DELETE { numericId } - unblock. */
export async function DELETE(req: Request) {
  const me = await getUser();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const target = await targetOf(req);
  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });
  await prisma.userBlock.deleteMany({ where: { blockerId: me.id, blockedId: target.id } });
  return NextResponse.json({ ok: true, blocked: false });
}
