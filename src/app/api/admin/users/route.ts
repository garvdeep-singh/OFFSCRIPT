import { NextResponse, type NextRequest } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";

export async function GET(request: NextRequest) {
  const auth = await requireApiActor({ requireAdmin: true, requireOnboarded: false });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const q = request.nextUrl.searchParams.get("q") ?? "";
  const res = await auth.repo.adminSearchUsers(auth.actor.userId, q);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 403 });
  return NextResponse.json({ users: res.data });
}

export async function POST(request: Request) {
  const auth = await requireApiActor({ requireAdmin: true, requireOnboarded: false });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { targetUserId, action, reason, suspendDays } = await request.json();
  if (!targetUserId || !["warning", "suspend", "ban", "restore"].includes(action) || !reason) {
    return NextResponse.json({ error: "Invalid moderation action payload." }, { status: 400 });
  }
  const res = await auth.repo.adminModerateUser(
    auth.actor.userId,
    String(targetUserId),
    action,
    String(reason),
    suspendDays ? Number(suspendDays) : 7
  );
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true });
}
