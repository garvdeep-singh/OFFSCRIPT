"use client";

import * as React from "react";
import type { ReportStatus, UserReport } from "@/lib/domain/types";
import { formatRelativeTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Label, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export function AdminReportsClient({
  initialReports,
}: {
  initialReports: UserReport[];
}) {
  const { toast } = useToast();
  const [reports, setReports] = React.useState(initialReports);
  const [activeReport, setActiveReport] = React.useState<string | null>(null);
  const [nextStatus, setNextStatus] = React.useState<ReportStatus>("under_review");
  const [notes, setNotes] = React.useState("");

  async function saveUpdate(reportId: string) {
    const res = await fetch("/api/admin/reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reportId,
        status: nextStatus,
        moderationNotes: notes,
      }),
    });
    if (res.ok) {
      toast({ kind: "success", title: "Report updated" });
      setActiveReport(null);
      const refreshed = await fetch("/api/admin/reports");
      if (refreshed.ok) {
        const data = await refreshed.json();
        setReports(data.reports);
      }
    }
  }

  if (reports.length === 0) {
    return (
      <EmptyState
        title="No safety reports in queue"
        description="Submitted community reports will appear here for review."
      />
    );
  }

  return (
    <div className="space-y-4">
      {reports.map((r) => (
        <Card key={r.id}>
          <CardContent className="pt-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="warning">{r.category}</Badge>
                <Badge variant="outline">{r.status}</Badge>
                <span className="text-xs text-[#737C7D]">
                  {formatRelativeTime(r.createdAt)}
                </span>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setActiveReport(activeReport === r.id ? null : r.id);
                  setNextStatus(r.status);
                  setNotes(r.moderationNotes ?? "");
                }}
              >
                Review
              </Button>
            </div>

            <p className="text-sm font-medium text-[#17252C]">
              Reporter: {r.reporterName ?? r.reporterId} → Reported:{" "}
              {r.reportedUserName ?? r.reportedUserId}
            </p>
            <p className="text-sm text-[#263238] rounded-xl bg-[#F5F3EE] p-3">
              {r.description}
            </p>
            {r.moderationNotes && (
              <p className="text-xs text-[#737C7D]">
                Moderation notes: {r.moderationNotes}
              </p>
            )}

            {activeReport === r.id && (
              <div className="pt-3 border-t border-[#F0EDE5] space-y-3">
                <div>
                  <Label>Status</Label>
                  <Select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as ReportStatus)}
                  >
                    <option value="pending">Pending</option>
                    <option value="under_review">Under review</option>
                    <option value="resolved">Resolved</option>
                    <option value="dismissed">Dismissed</option>
                  </Select>
                </div>
                <div>
                  <Label>Moderation notes</Label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Document review findings..."
                  />
                </div>
                <Button size="sm" onClick={() => saveUpdate(r.id)}>
                  Save review decision
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
