import { redirect } from "next/navigation";
import { PublicHeader } from "@/components/layout/public-header";
import { LoginForm } from "@/components/auth/login-form";
import { getSessionActor } from "@/lib/data";
import { getDataBackendMode } from "@/lib/supabase/config";

export const metadata = {
  title: "Log in",
};

export default async function LoginPage() {
  const actor = await getSessionActor();
  if (actor?.emailVerified) {
    redirect(actor.profile?.onboardingCompleted ? "/discover" : "/onboarding");
  }
  const mode = getDataBackendMode();

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F3EE]">
      <PublicHeader />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <LoginForm
          isUnconfigured={mode === "unconfigured"}
          isLocalDemo={mode === "local"}
        />
      </main>
    </div>
  );
}
