import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { AdminNav } from "@/components/admin/admin-nav";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdminActor } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";
import { formatRelativeTime } from "@/lib/utils";

export const metadata = {
  title: "Admin Dashboard",
};

export default async function AdminOverviewPage() {
  const actor = await requireAdminActor();
  const repo = getRepository()!;
  const [statsRes, logsRes] = await Promise.all([
    repo.getAdminDashboardStats(actor.userId),
    repo.adminListAuditLogs(actor.userId),
  ]);

  const stats = statsRes.data ?? {
    totalUsers: 0,
    verifiedUsers: 0,
    activeUsers: 0,
    pendingReports: 0,
    activeStudySessions: 0,
  };
  const auditLogs = logsRes.data ?? [];

  const cards = [
    { label: "Total registered", value: stats.totalUsers },
    { label: "Verified @nitj.ac.in", value: stats.verifiedUsers },
    { label: "Active accounts", value: stats.activeUsers },
    { label: "Pending reports", value: stats.pendingReports },
    { label: "Active study sessions", value: stats.activeStudySessions },
  ];

  return (
    <AuthenticatedPage>
      <div className="space-y-6">
        <div>
          <Badge variant="sage">Protected Campus Moderation</Badge>
          <h1 className="mt-2 font-display text-3xl font-bold text-[#17252C]">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#737C7D]">
            Aggregate campus health, safety moderation, and metadata configuration. Private messages are never accessible here.
          </p>
        </div>

        <AdminNav />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {cards.map((c) => (
            <Card key={c.label}>
              <CardContent className="pt-5">
                <p className="text-xs font-medium uppercase tracking-wider text-[#737C7D]">
                  {c.label}
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-[#17252C]">
                  {c.value}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Recent Moderation &amp; Config Audit Trail</CardTitle>
          </CardHeader>
          <CardContent>
            {auditLogs.length === 0 ? (
              <p className="text-sm text-[#737C7D]">No moderation actions recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#F0EDE5]">
                {auditLogs.slice(0, 15).map((log) => (
                  <div key={log.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <Badge variant="outline" className="mr-2">
                        {log.actionType}
                      </Badge>
                      <span className="text-sm text-[#263238]">{log.reason}</span>
                    </div>
                    <span className="text-xs text-[#737C7D] shrink-0">
                      {formatRelativeTime(log.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AuthenticatedPage>
  );
}
