import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PublicHeader } from "@/components/layout/public-header";
import { VerifyEmailClient } from "@/components/auth/verify-email-client";
import { getSessionActor } from "@/lib/data";

export const metadata = {
  title: "Verify institutional email",
};

export default async function VerifyEmailPage() {
  const actor = await getSessionActor();
  if (actor?.emailVerified) {
    redirect(actor.profile?.onboardingCompleted ? "/discover" : "/onboarding");
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F3EE]">
      <PublicHeader />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <Suspense fallback={<div className="text-sm text-[#737C7D]">Loading...</div>}>
          <VerifyEmailClient email={actor?.email} />
        </Suspense>
      </main>
    </div>
  );
}
