import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";

export async function POST(request: Request) {
  const auth = await requireApiActor({ requireOnboarded: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { targetUserId } = await request.json();
  if (!targetUserId) {
    return NextResponse.json({ error: "targetUserId is required." }, { status: 400 });
  }
  const res = await auth.repo.skipProfile(auth.actor.userId, String(targetUserId));
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true });
}
