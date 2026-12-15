import * as React from "react";
import { requireVerifiedUser, getShellCounts } from "@/lib/auth/guards";
import { AppShell } from "./app-shell";
import { isLocalBackendEnabled } from "@/lib/supabase/config";

export async function AuthenticatedPage({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await requireVerifiedUser();
  const counts = await getShellCounts(actor.userId);

  return (
    <AppShell
      profile={actor.profile!}
      isAdmin={actor.isAdmin}
      unreadNotifications={counts.unreadNotifications}
      unreadMessages={counts.unreadMessages}
      isLocalDemoMode={isLocalBackendEnabled()}
    >
      {children}
    </AppShell>
  );
}
