import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { AdminNav } from "@/components/admin/admin-nav";
import { AdminUsersClient } from "@/components/admin/admin-users-client";
import { requireAdminActor } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";

export const metadata = {
  title: "Admin — Users",
};

export default async function AdminUsersPage() {
  const actor = await requireAdminActor();
  const repo = getRepository()!;
  const res = await repo.adminSearchUsers(actor.userId, "");

  return (
    <AuthenticatedPage>
      <div className="space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#17252C]">
          User Management
        </h1>
        <AdminNav />
        <AdminUsersClient initialUsers={res.data ?? []} />
      </div>
    </AuthenticatedPage>
  );
}
