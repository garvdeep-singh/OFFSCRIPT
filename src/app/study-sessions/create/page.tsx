import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { SessionFormClient } from "@/components/sessions/session-form-client";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { getSafeCampusMetadata } from "@/lib/data";
import { getTomorrowDateString } from "@/lib/utils";

export const metadata = {
  title: "Create Study Session",
};

export default async function CreateStudySessionPage() {
  await requireVerifiedUser();
  const metadata = await getSafeCampusMetadata();
  const defaultDate = getTomorrowDateString();

  return (
    <AuthenticatedPage>
      <SessionFormClient metadata={metadata} defaultDate={defaultDate} />
    </AuthenticatedPage>
  );
}
