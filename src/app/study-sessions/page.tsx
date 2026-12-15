import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { SessionsBrowseClient } from "@/components/sessions/sessions-browse-client";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { getRepository, getSafeCampusMetadata } from "@/lib/data";

export const metadata = {
  title: "Study Sessions",
};

export default async function StudySessionsPage() {
  const actor = await requireVerifiedUser();
  const repo = getRepository()!;
  const [sessions, metadata] = await Promise.all([
    repo.listStudySessions(actor.userId, {}),
    getSafeCampusMetadata(),
  ]);

  return (
    <AuthenticatedPage>
      <SessionsBrowseClient initialSessions={sessions} metadata={metadata} />
    </AuthenticatedPage>
  );
}
