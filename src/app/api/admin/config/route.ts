import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";

export async function POST(request: Request) {
  const auth = await requireApiActor({ requireAdmin: true, requireOnboarded: false });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { entity, payload } = await request.json();

  if (entity === "branch") {
    const res = await auth.repo.adminAddBranch(auth.actor.userId, payload);
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ ok: true, item: res.data }, { status: 201 });
  }
  if (entity === "location") {
    const res = await auth.repo.adminAddLocation(auth.actor.userId, payload);
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ ok: true, item: res.data }, { status: 201 });
  }
  if (entity === "announcement") {
    const res = await auth.repo.adminAddAnnouncement(auth.actor.userId, payload);
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ ok: true, item: res.data }, { status: 201 });
  }

  return NextResponse.json({ error: "Unsupported configuration entity." }, { status: 400 });
}
