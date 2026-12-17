import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";

async function getStaff() {
  const cookieStore = await cookies();
  const token = cookieStore.get("pv_session")?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { token },
    select: { expiresAt: true, user: { select: { role: true } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  const r = session.user.role;
  return r === "SUPERADMIN" || r === "ADMIN" || r === "MOD" ? session.user : null;
}

/** PATCH { action: "resolve" | "reopen" } */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getStaff())) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;
  const { action } = await req.json().catch(() => ({ action: "" }));
  if (action !== "resolve" && action !== "reopen") return NextResponse.json({ error: "Bad action" }, { status: 400 });
  await prisma.messageReport.update({ where: { id }, data: { status: action === "resolve" ? "DONE" : "OPEN" } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getStaff())) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;
  await prisma.messageReport.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
