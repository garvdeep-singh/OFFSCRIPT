import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { MyProfileClient } from "@/components/profile/my-profile-client";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { getSafeCampusMetadata } from "@/lib/data";

export const metadata = {
  title: "My Profile",
};

export default async function MyProfilePage() {
  const actor = await requireVerifiedUser();
  const campusMetadata = await getSafeCampusMetadata();

  return (
    <AuthenticatedPage>
      <MyProfileClient
        initialProfile={actor.profile!}
        metadata={campusMetadata}
      />
    </AuthenticatedPage>
  );
}
