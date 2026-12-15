import { NextResponse, type NextRequest } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";
import { studySessionSchema } from "@/lib/domain/validation";
import type { StudyStyle } from "@/lib/domain/types";

export async function GET(request: NextRequest) {
  const auth = await requireApiActor({ requireOnboarded: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const sp = request.nextUrl.searchParams;
  const sessions = await auth.repo.listStudySessions(auth.actor.userId, {
    date: sp.get("date") || undefined,
    locationId: sp.get("locationId") || undefined,
    sessionType: (sp.get("sessionType") as StudyStyle) || undefined,
    search: sp.get("search") || undefined,
    onlyMine: sp.get("onlyMine") === "true",
  });
  return NextResponse.json({ sessions });
}

export async function POST(request: Request) {
  const auth = await requireApiActor({ requireOnboarded: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = await request.json();
  const parsed = studySessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid session fields." },
      { status: 400 }
    );
  }
  const res = await auth.repo.createStudySession(auth.actor.userId, parsed.data);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true, session: res.data }, { status: 201 });
}
