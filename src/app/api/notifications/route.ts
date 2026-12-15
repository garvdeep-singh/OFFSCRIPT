import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";

export async function GET() {
  const auth = await requireApiActor({ requireOnboarded: false });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const notifications = await auth.repo.listNotifications(auth.actor.userId);
  return NextResponse.json({ notifications });
}

export async function PATCH(request: Request) {
  const auth = await requireApiActor({ requireOnboarded: false });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = await request.json();
  if (body.markAll) {
    await auth.repo.markAllNotificationsRead(auth.actor.userId);
    return NextResponse.json({ ok: true });
  }
  if (body.notificationId) {
    const res = await auth.repo.markNotificationRead(
      auth.actor.userId,
      String(body.notificationId)
    );
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 404 });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Invalid request." }, { status: 400 });
}
