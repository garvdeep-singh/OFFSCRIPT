import { redirect } from "next/navigation";
import { PublicHeader } from "@/components/layout/public-header";
import { SignupForm } from "@/components/auth/signup-form";
import { getSessionActor } from "@/lib/data";
import { getDataBackendMode } from "@/lib/supabase/config";

export const metadata = {
  title: "Sign up",
};

export default async function SignupPage() {
  const actor = await getSessionActor();
  if (actor?.emailVerified && actor.profile?.onboardingCompleted) {
    redirect("/discover");
  }
  const mode = getDataBackendMode();

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F3EE]">
      <PublicHeader />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <SignupForm isUnconfigured={mode === "unconfigured"} />
      </main>
    </div>
  );
}
