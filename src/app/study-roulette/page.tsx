import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { RouletteClient } from "@/components/roulette/roulette-client";
import { requireVerifiedUser } from "@/lib/auth/guards";

export const metadata = {
  title: "Study Roulette",
};

export default async function StudyRoulettePage() {
  const actor = await requireVerifiedUser();

  return (
    <AuthenticatedPage>
      <RouletteClient initialPreferences={actor.profile?.preferences} />
    </AuthenticatedPage>
  );
}
