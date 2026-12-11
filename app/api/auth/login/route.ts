import { NextResponse } from "next/server";
import bcrypt from "bcrypt";
import { prisma } from "@/app/lib/prisma";
import { randomBytes } from "crypto";
import { logLogin, logFailedLogin } from "@/app/lib/discord";
import { consume, blocked, forget, clientIp, tooMany } from "@/app/lib/rateLimit";

export async function POST(req: Request) {
  try {
    const ip = clientIp(req);
    const ipWait = consume("login-ip:" + ip, 30, 10 * 60_000);
    if (ipWait) return tooMany(ipWait, "login attempts");

    const body = await req.json();
    const identifier = String(body.identifier ?? "").trim(); // username OR email
    const password = String(body.password ?? "");

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Missing identifier or password" },
        { status: 400 }
      );
    }

    // wrong guesses are counted per account name, so one account cannot be guessed at from many addresses
    const failKey = "login-fail:" + identifier.toLowerCase();
    const lockWait = blocked(failKey, 8);
    if (lockWait) return tooMany(lockWait, "failed logins");

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: identifier.toLowerCase() }, { username: identifier }],
      },
    });

    if (!user) {
      consume(failKey, 8, 15 * 60_000);
      logFailedLogin({ identifier, ip });
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) {
      consume(failKey, 8, 15 * 60_000);
      logFailedLogin({ identifier, ip });
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    forget(failKey);
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30); // 30 days

    await prisma.session.create({
      data: {
        token,
        userId: user.id,
        expiresAt,
      },
    });

    logLogin({ username: user.username, ip });

    // Cookie-based session token
    const res = NextResponse.json({ ok: true });
    res.cookies.set("pv_session", token, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      expires: expiresAt,
    });

    return res;
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
