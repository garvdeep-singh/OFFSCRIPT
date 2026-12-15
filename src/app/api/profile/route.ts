import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";
import { profileUpdateSchema } from "@/lib/domain/validation";

export async function GET() {
  const auth = await requireApiActor({ requireOnboarded: false });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  return NextResponse.json({ profile: auth.actor.profile });
}

export async function PATCH(request: Request) {
  const auth = await requireApiActor({ requireOnboarded: false });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = await request.json();
  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid profile data." },
      { status: 400 }
    );
  }
  const res = await auth.repo.updateProfile(auth.actor.userId, parsed.data);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true, profile: res.data });
}
