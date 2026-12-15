import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { AdminNav } from "@/components/admin/admin-nav";
import { AdminReportsClient } from "@/components/admin/admin-reports-client";
import { requireAdminActor } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";

export const metadata = {
  title: "Admin — Reports",
};

export default async function AdminReportsPage() {
  const actor = await requireAdminActor();
  const repo = getRepository()!;
  const res = await repo.adminListReports(actor.userId);

  return (
    <AuthenticatedPage>
      <div className="space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#17252C]">
          Moderation Report Queue
        </h1>
        <AdminNav />
        <AdminReportsClient initialReports={res.data ?? []} />
      </div>
    </AuthenticatedPage>
  );
}
