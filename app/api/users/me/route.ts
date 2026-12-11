import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";
import { logProfileUpdate } from "@/app/lib/discord";

async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("pv_session")?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { token },
    select: {
      expiresAt: true,
      user: { select: { id: true, role: true } },
    },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return session.user;
}

/** Only pictures that live on UploadThing's file hosts are accepted as avatar or banner. */
function isUploadedImage(v: unknown): v is string {
  if (typeof v !== "string" || v.length > 500) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && (u.hostname === "utfs.io" || u.hostname.endsWith(".ufs.sh") || u.hostname.endsWith(".utfs.io"));
  } catch { return false; }
}

// PATCH /api/users/me - update bio, avatarUrl or bannerUrl.
// The picture is also saved by the UploadThing callback, but that callback comes from the internet and can be
// blocked (for example by Cloudflare's challenge), so the browser saves the returned URL here as well.

export async function PATCH(req: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const user = await prisma.user.findUnique({ where: { id: sessionUser.id }, select: { username: true } });

    const body = await req.json();
    const { bio, avatarUrl, bannerUrl } = body as { bio?: string; avatarUrl?: string; bannerUrl?: string };

    // Only allow known fields
    const data: { bio?: string | null; avatarUrl?: string; bannerUrl?: string } = {};
    if (avatarUrl !== undefined) {
      if (!isUploadedImage(avatarUrl)) return NextResponse.json({ error: "Invalid image" }, { status: 400 });
      data.avatarUrl = avatarUrl;
    }
    if (bannerUrl !== undefined) {
      if (!isUploadedImage(bannerUrl)) return NextResponse.json({ error: "Invalid image" }, { status: 400 });
      data.bannerUrl = bannerUrl;
    }
    if (bio !== undefined) {
      const trimmed = typeof bio === "string" ? bio.trim().slice(0, 280) : null;
      data.bio = trimmed || null;
    }

    const updated = await prisma.user.update({
      where: { id: sessionUser.id },
      data,
      select: { bio: true, avatarUrl: true, bannerUrl: true },
    });

    const updatedFields = Object.keys(data);
    if (updatedFields.length > 0 && user) {
      logProfileUpdate({ username: user.username, fields: updatedFields });
    }

    return NextResponse.json({ ok: true, user: updated });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
