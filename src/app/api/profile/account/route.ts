import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";

export async function POST(request: Request) {
  const auth = await requireApiActor({ requireOnboarded: false });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { action, reason } = await request.json();
  if (action === "deactivate") {
    const res = await auth.repo.deactivateAccount(auth.actor.userId);
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  if (action === "request_deletion") {
    const res = await auth.repo.requestAccountDeletion(
      auth.actor.userId,
      reason ? String(reason) : undefined
    );
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Invalid account action." }, { status: 400 });
}
