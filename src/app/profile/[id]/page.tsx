import { notFound, redirect } from "next/navigation";
import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { PeerProfileActions } from "@/components/profile/peer-profile-actions";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";
import { formatIntentionLabel, formatStudyStyleLabel } from "@/lib/utils";

export const metadata = {
  title: "Student Profile",
};

export default async function PeerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const actor = await requireVerifiedUser();
  if (id === actor.userId) {
    redirect("/profile");
  }

  const repo = getRepository()!;
  const res = await repo.getPublicProfileById(actor.userId, id);
  if (!res.ok || !res.data) {
    notFound();
  }

  const { profile, connectionStatus, pendingRequestId, conversationId, compatibility } =
    res.data;

  return (
    <AuthenticatedPage>
      <div className="max-w-3xl mx-auto space-y-6">
        <Card>
          <CardContent className="pt-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
              <div className="flex items-center gap-4">
                <Avatar src={profile.avatarUrl} name={profile.fullName} size="xl" />
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#17252C]">
                    {profile.fullName}
                  </h1>
                  <p className="text-sm text-[#737C7D]">
                    {profile.branchName ?? profile.branchCode ?? "NIT Jalandhar"} ·{" "}
                    {profile.academicYearLabel}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {compatibility && (
                      <Badge variant="lavender">
                        {compatibility.score}% overlap
                      </Badge>
                    )}
                    {profile.intentions.map((intent) => (
                      <Badge key={intent} variant="outline">
                        {formatIntentionLabel(intent)}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <PeerProfileActions
              targetUserId={profile.id}
              targetName={profile.fullName}
              connectionStatus={connectionStatus}
              pendingRequestId={pendingRequestId}
              conversationId={conversationId}
            />

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#737C7D]">
                About
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#263238]">
                {profile.bio}
              </p>
            </div>

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#737C7D]">
                Interests
              </h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {profile.interests.map((i) => (
                  <Badge key={i.id} variant="sage">
                    {i.name}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 rounded-2xl bg-[#F5F3EE] p-4 text-sm">
              <div>
                <span className="text-xs text-[#737C7D] block">Study preference</span>
                <span className="font-medium text-[#17252C]">
                  {formatStudyStyleLabel(profile.preferredStudyStyle)}
                  {profile.preferredStudyLocationName
                    ? ` · ${profile.preferredStudyLocationName}`
                    : ""}
                </span>
              </div>
              {profile.availabilityNote && (
                <div>
                  <span className="text-xs text-[#737C7D] block">Availability</span>
                  <span>{profile.availabilityNote}</span>
                </div>
              )}
              {profile.hobbies.length > 0 && (
                <div>
                  <span className="text-xs text-[#737C7D] block">Hobbies</span>
                  <span>{profile.hobbies.join(", ")}</span>
                </div>
              )}
              {profile.favouriteMusic && (
                <div>
                  <span className="text-xs text-[#737C7D] block">Music</span>
                  <span>{profile.favouriteMusic}</span>
                </div>
              )}
              {profile.favouriteMovies && (
                <div>
                  <span className="text-xs text-[#737C7D] block">Movies / shows</span>
                  <span>{profile.favouriteMovies}</span>
                </div>
              )}
              {profile.instagramUsername && (
                <div>
                  <span className="text-xs text-[#737C7D] block">Instagram</span>
                  <span>@{profile.instagramUsername}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AuthenticatedPage>
  );
}
