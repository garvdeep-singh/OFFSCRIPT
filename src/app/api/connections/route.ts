import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";
import { connectionRequestSchema } from "@/lib/domain/validation";

export async function GET() {
  const auth = await requireApiActor({ requireOnboarded: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const overview = await auth.repo.getMatchesOverview(auth.actor.userId);
  return NextResponse.json(overview);
}

export async function POST(request: Request) {
  const auth = await requireApiActor({ requireOnboarded: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = await request.json();
  const parsed = connectionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid connection request." },
      { status: 400 }
    );
  }

  const res = await auth.repo.sendConnectionRequest(
    auth.actor.userId,
    parsed.data.receiverId,
    parsed.data.introNote
  );
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true, request: res.data }, { status: 201 });
}
