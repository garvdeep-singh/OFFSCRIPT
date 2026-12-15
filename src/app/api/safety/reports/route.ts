import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";
import { reportSchema } from "@/lib/domain/validation";

export async function POST(request: Request) {
  const auth = await requireApiActor({ requireOnboarded: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = await request.json();
  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid report fields." },
      { status: 400 }
    );
  }
  const res = await auth.repo.submitReport(auth.actor.userId, parsed.data);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true, report: res.data }, { status: 201 });
}
