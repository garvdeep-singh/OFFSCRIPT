import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { SettingsClient } from "@/components/profile/settings-client";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";

export const metadata = {
  title: "Settings & Safety",
};

export default async function SettingsPage() {
  const actor = await requireVerifiedUser();
  const repo = getRepository()!;
  const blocks = await repo.listBlockedUsers(actor.userId);

  return (
    <AuthenticatedPage>
      <SettingsClient
        initialPreferences={
          actor.profile?.preferences ?? {
            userId: actor.userId,
            discoverable: true,
            showAvailability: true,
            showInstagram: false,
            showStudySessions: true,
            showMusicMovies: true,
            studyRouletteOptIn: false,
            rouletteWindow: "today_evening",
            rouletteSessionType: "casual_study_and_conversation",
            rouletteDurationMinutes: 60,
            rouletteGroupPreference: "individual",
            rouletteSubject: null,
            preferredBranchIds: [],
            preferredYearIds: [],
            preferredIntentions: [],
          }
        }
        initialBlocks={blocks}
      />
    </AuthenticatedPage>
  );
}
