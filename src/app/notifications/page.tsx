import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { NotificationsClient } from "@/components/notifications/notifications-client";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";

export const metadata = {
  title: "Notifications",
};

export default async function NotificationsPage() {
  const actor = await requireVerifiedUser();
  const repo = getRepository()!;
  const notifications = await repo.listNotifications(actor.userId);

  return (
    <AuthenticatedPage>
      <NotificationsClient initialNotifications={notifications} />
    </AuthenticatedPage>
  );
}
