import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/layout/brand-logo";
import { OnboardingWizard } from "@/components/auth/onboarding-wizard";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { getSafeCampusMetadata } from "@/lib/data";

export const metadata = {
  title: "Onboarding",
};

export default async function OnboardingPage() {
  const actor = await requireVerifiedUser({ allowIncompleteOnboarding: true });
  if (actor.profile?.onboardingCompleted) {
    redirect("/discover");
  }
  const metadata = await getSafeCampusMetadata();

  return (
    <div className="min-h-screen bg-[#F5F3EE]">
      <header className="border-b border-[#E3DFD6] bg-[#F5F3EE]">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <BrandLogo href="/" />
          <span className="text-xs font-medium text-[#737C7D]">
            Verified campus setup
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <OnboardingWizard initialProfile={actor.profile} metadata={metadata} />
      </main>
    </div>
  );
}
