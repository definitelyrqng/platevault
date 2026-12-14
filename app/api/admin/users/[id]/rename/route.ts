import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";
import { sendUsernameChangedEmail } from "@/app/lib/email";

async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("pv_session")?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { token },
    select: { expiresAt: true, user: { select: { id: true, role: true } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return session.user;
}

const VALID = /^[a-zA-Z0-9._]{3,20}$/;

// POST - change a member's username and tell them by email
// Body: { username: string, oldUsername?: string, reason?: string }
// If `username` is already their name (changed directly in the database), give `oldUsername` to only send the notice.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (actor.role !== "SUPERADMIN" && actor.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const username = String(body.username ?? "").trim();
  const typedOld = String(body.oldUsername ?? "").trim().slice(0, 40);
  const reason = String(body.reason ?? "").trim().slice(0, 300);

  const target = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true, username: true, email: true } });
  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });
  if (target.role === "SUPERADMIN" || (target.role === "ADMIN" && actor.role !== "SUPERADMIN")) {
    return NextResponse.json({ error: "You cannot rename this account" }, { status: 403 });
  }

  const changing = username !== target.username;
  if (!changing && !typedOld) return NextResponse.json({ error: "Enter a new username, or the old one to only send the email." }, { status: 400 });

  if (changing) {
    if (!VALID.test(username)) return NextResponse.json({ error: "3-20 characters: letters, numbers, . and _" }, { status: 400 });
    const taken = await prisma.user.findFirst({ where: { username: { equals: username, mode: "insensitive" }, id: { not: id } }, select: { id: true } });
    if (taken) return NextResponse.json({ error: "That username is already taken" }, { status: 409 });
    await prisma.user.update({ where: { id }, data: { username } });
  }

  const oldUsername = changing ? target.username : typedOld;
  await prisma.notification.create({
    data: {
      userId: id,
      type: "SYSTEM",
      title: `Your username is now @${username}`,
      message: `It was changed from @${oldUsername} by a PlateVault administrator.`,
    },
  });
  const emailed = await sendUsernameChangedEmail({ to: target.email, oldUsername, newUsername: username, reason });

  return NextResponse.json({ ok: true, changed: changing, emailed });
}
