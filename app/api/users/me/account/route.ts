import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import bcrypt from "bcrypt";
import { prisma } from "@/app/lib/prisma";
import { logProfileUpdate } from "@/app/lib/discord";
import { isStrongPassword, PASSWORD_RULE } from "@/app/lib/password";

// Wrong "current password" attempts per account. Kept in memory: the site runs as one long-lived server.
const failures = new Map<string, { count: number; until: number }>();
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;

async function getSession() {
  const token = (await cookies()).get("pv_session")?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { token },
    select: { id: true, expiresAt: true, user: { select: { id: true, username: true, email: true, password: true, createdAt: true } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return session;
}

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

// GET — what the account tab shows
export async function GET() {
  const session = await getSession();
  if (!session) return fail("Unauthorized", 401);
  const otherSessions = await prisma.session.count({
    where: { userId: session.user.id, id: { not: session.id }, expiresAt: { gt: new Date() } },
  });
  return NextResponse.json({ email: session.user.email, createdAt: session.user.createdAt, otherSessions });
}

// POST { action: "password" | "email" | "logout-others", ... }
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("Unauthorized", 401);
    const { user } = session;
    const body = await req.json().catch(() => ({}));
    const others = { userId: user.id, id: { not: session.id } };

    if (body.action === "logout-others") {
      await prisma.session.deleteMany({ where: others });
      return NextResponse.json({ ok: true });
    }
    if (body.action !== "password" && body.action !== "email") return fail("Unknown action.");

    // changing the password or email needs the current password
    const record = failures.get(user.id);
    if (record && record.count >= MAX_FAILURES && record.until > Date.now()) {
      return fail("Too many wrong passwords. Try again in 15 minutes.", 429);
    }
    const current = typeof body.currentPassword === "string" ? body.currentPassword : "";
    if (!current || !(await bcrypt.compare(current, user.password))) {
      const count = record && record.until > Date.now() ? record.count + 1 : 1;
      failures.set(user.id, { count, until: Date.now() + LOCK_MS });
      return fail("Your current password is wrong.");
    }
    failures.delete(user.id);

    // an old reset link must stop working after either change
    const dropResetLinks = prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });

    if (body.action === "password") {
      const next = typeof body.newPassword === "string" ? body.newPassword : "";
      if (!isStrongPassword(next)) return fail(`New password needs ${PASSWORD_RULE}`);
      if (next === current) return fail("The new password is the same as the current one.");
      await prisma.$transaction([
        prisma.user.update({ where: { id: user.id }, data: { password: await bcrypt.hash(next, 12) } }),
        prisma.session.deleteMany({ where: others }),
        dropResetLinks,
      ]);
      logProfileUpdate({ username: user.username, fields: ["password"] });
      return NextResponse.json({ ok: true });
    }

    const email = String(body.email ?? "").trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Enter a valid email address.");
    if (email === user.email) return fail("That is already your email.");
    if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
      return fail("Another account already uses that email.", 409);
    }
    await prisma.$transaction([prisma.user.update({ where: { id: user.id }, data: { email } }), dropResetLinks]);
    logProfileUpdate({ username: user.username, fields: ["email"] });
    return NextResponse.json({ ok: true, email });
  } catch (e) {
    console.error("[account]", e);
    return fail("Server error", 500);
  }
}
