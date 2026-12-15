import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { MatchesClient } from "@/components/matches/matches-client";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";

export const metadata = {
  title: "Matches",
};

export default async function MatchesPage() {
  const actor = await requireVerifiedUser();
  const repo = getRepository()!;
  const overview = await repo.getMatchesOverview(actor.userId);

  return (
    <AuthenticatedPage>
      <MatchesClient
        initialIncoming={overview.incoming}
        initialOutgoing={overview.outgoing}
        initialAccepted={overview.accepted}
        initialHistory={overview.history}
      />
    </AuthenticatedPage>
  );
}
