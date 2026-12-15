import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";

export async function GET() {
  const auth = await requireApiActor({ requireOnboarded: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const blocks = await auth.repo.listBlockedUsers(auth.actor.userId);
  return NextResponse.json({ blocks });
}

export async function POST(request: Request) {
  const auth = await requireApiActor({ requireOnboarded: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { blockedId, reason } = await request.json();
  if (!blockedId) {
    return NextResponse.json({ error: "blockedId is required." }, { status: 400 });
  }
  const res = await auth.repo.blockUser(
    auth.actor.userId,
    String(blockedId),
    reason ? String(reason) : undefined
  );
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await requireApiActor({ requireOnboarded: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { blockedId } = await request.json();
  if (!blockedId) {
    return NextResponse.json({ error: "blockedId is required." }, { status: 400 });
  }
  const res = await auth.repo.unblockUser(auth.actor.userId, String(blockedId));
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true });
}
