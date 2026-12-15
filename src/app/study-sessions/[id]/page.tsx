import { notFound } from "next/navigation";
import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { SessionDetailClient } from "@/components/sessions/session-detail-client";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { getRepository, getSafeCampusMetadata } from "@/lib/data";

export const metadata = {
  title: "Study Session Details",
};

export default async function StudySessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const actor = await requireVerifiedUser();
  const repo = getRepository()!;
  const [res, campusMetadata] = await Promise.all([
    repo.getStudySessionDetail(actor.userId, id),
    getSafeCampusMetadata(),
  ]);

  if (!res.ok || !res.data) {
    notFound();
  }

  return (
    <AuthenticatedPage>
      <SessionDetailClient
        initialSession={res.data}
        viewerId={actor.userId}
        metadata={campusMetadata}
      />
    </AuthenticatedPage>
  );
}
