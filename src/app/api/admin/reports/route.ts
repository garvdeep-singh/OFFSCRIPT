import { NextResponse, type NextRequest } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";
import type { ReportStatus } from "@/lib/domain/types";

export async function GET(request: NextRequest) {
  const auth = await requireApiActor({ requireAdmin: true, requireOnboarded: false });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const status = request.nextUrl.searchParams.get("status") as ReportStatus | null;
  const res = await auth.repo.adminListReports(
    auth.actor.userId,
    status || undefined
  );
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 403 });
  return NextResponse.json({ reports: res.data });
}

export async function PATCH(request: Request) {
  const auth = await requireApiActor({ requireAdmin: true, requireOnboarded: false });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { reportId, status, moderationNotes } = await request.json();
  if (!reportId || !["pending", "under_review", "resolved", "dismissed"].includes(status)) {
    return NextResponse.json({ error: "Invalid report update." }, { status: 400 });
  }
  const res = await auth.repo.adminUpdateReport(
    auth.actor.userId,
    String(reportId),
    status,
    String(moderationNotes ?? "")
  );
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true });
}
