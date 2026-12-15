import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { AdminNav } from "@/components/admin/admin-nav";
import { AdminConfigClient } from "@/components/admin/admin-config-client";
import { requireAdminActor } from "@/lib/auth/guards";
import { getSafeCampusMetadata } from "@/lib/data";

export const metadata = {
  title: "Admin — Campus Configuration",
};

export default async function AdminSettingsPage() {
  await requireAdminActor();
  const metadata = await getSafeCampusMetadata();

  return (
    <AuthenticatedPage>
      <div className="space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#17252C]">
          Campus Configuration
        </h1>
        <AdminNav />
        <AdminConfigClient metadata={metadata} />
      </div>
    </AuthenticatedPage>
  );
}
