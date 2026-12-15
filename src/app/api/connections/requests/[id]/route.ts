import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiActor({ requireOnboarded: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { id } = await context.params;
  const { action } = await request.json();
  if (!["accepted", "declined", "cancelled"].includes(action)) {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }

  const res = await auth.repo.respondToConnectionRequest(
    auth.actor.userId,
    id,
    action
  );
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true, ...res.data });
}
