import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";

export async function PATCH(request: Request) {
  const auth = await requireApiActor({ requireOnboarded: false });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = await request.json();
  const res = await auth.repo.updatePreferences(auth.actor.userId, body);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true, preferences: res.data });
}
