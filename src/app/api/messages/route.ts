import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";

export async function GET() {
  const auth = await requireApiActor({ requireOnboarded: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const conversations = await auth.repo.listConversations(auth.actor.userId);
  return NextResponse.json({ conversations });
}
