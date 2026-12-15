import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { DiscoverClient } from "@/components/discover/discover-client";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { getRepository, getSafeCampusMetadata } from "@/lib/data";

export const metadata = {
  title: "Discover",
};

export default async function DiscoverPage() {
  const actor = await requireVerifiedUser();
  const repo = getRepository()!;
  const [feed, campusMetadata] = await Promise.all([
    repo.getDiscoveryFeed(actor.userId, { page: 1, pageSize: 12 }),
    getSafeCampusMetadata(),
  ]);

  return (
    <AuthenticatedPage>
      <DiscoverClient
        initialCandidates={feed.candidates}
        initialTotal={feed.total}
        metadata={campusMetadata}
      />
    </AuthenticatedPage>
  );
}
