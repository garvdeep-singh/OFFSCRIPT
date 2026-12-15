import Link from "next/link";
import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { AdminNav } from "@/components/admin/admin-nav";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { requireAdminActor } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";

export const metadata = {
  title: "Admin — Study Sessions",
};

export default async function AdminSessionsPage() {
  const actor = await requireAdminActor();
  const repo = getRepository()!;
  const res = await repo.adminListSessions(actor.userId);
  const sessions = res.data ?? [];

  return (
    <AuthenticatedPage>
      <div className="space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#17252C]">
          Study Sessions Oversight
        </h1>
        <AdminNav />

        <div className="space-y-3">
          {sessions.length === 0 ? (
            <p className="text-sm text-[#737C7D]">No study sessions found.</p>
          ) : (
            sessions.map((s) => (
              <Card key={s.id}>
                <CardContent className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/study-sessions/${s.id}`}
                        className="font-display text-base font-semibold text-[#17252C] hover:underline"
                      >
                        {s.title}
                      </Link>
                      <Badge variant="outline">{s.status}</Badge>
                    </div>
                    <p className="text-xs text-[#737C7D] mt-1">
                      {s.sessionDate} · {s.startTime} · {s.locationName} ·{" "}
                      {s.confirmedCount}/{s.maxParticipants} participants
                    </p>
                  </div>
                  <Link
                    href={`/study-sessions/${s.id}`}
                    className="text-xs font-medium text-[#17252C] underline"
                  >
                    Inspect
                  </Link>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </AuthenticatedPage>
  );
}
