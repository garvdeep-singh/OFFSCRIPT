import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";

export async function GET() {
  const auth = await requireApiActor({ requireAdmin: true, requireOnboarded: false });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const [stats, logs] = await Promise.all([
    auth.repo.getAdminDashboardStats(auth.actor.userId),
    auth.repo.adminListAuditLogs(auth.actor.userId),
  ]);
  if (!stats.ok) return NextResponse.json({ error: stats.error }, { status: 403 });
  return NextResponse.json({ stats: stats.data, auditLogs: logs.data ?? [] });
}
