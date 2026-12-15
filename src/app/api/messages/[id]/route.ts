import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";
import { messageSchema } from "@/lib/domain/validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiActor({ requireOnboarded: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { id } = await context.params;
  const res = await auth.repo.getConversationWithMessages(auth.actor.userId, id);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 403 });
  return NextResponse.json(res.data);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiActor({ requireOnboarded: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { id } = await context.params;
  const body = await request.json();
  const parsed = messageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid message." },
      { status: 400 }
    );
  }
  const res = await auth.repo.sendMessage(
    auth.actor.userId,
    id,
    parsed.data.body
  );
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 403 });
  return NextResponse.json({ ok: true, message: res.data }, { status: 201 });
}
