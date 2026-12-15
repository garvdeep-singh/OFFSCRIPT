import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { getSessionActor } from "@/lib/data";

export const metadata = {
  title: "Privacy Policy",
};

export default async function PrivacyPage() {
  const actor = await getSessionActor();

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F3EE]">
      <PublicHeader isAuthenticated={Boolean(actor)} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="font-display text-3xl font-bold text-[#17252C]">
          Privacy Policy
        </h1>
        <p className="mt-2 text-sm text-[#737C7D]">
          Designed with privacy-first defaults for NIT Jalandhar students.
        </p>

        <div className="mt-8 space-y-6 rounded-2xl border border-[#E3DFD6] bg-white p-6 sm:p-8 text-sm leading-relaxed text-[#263238]">
          <section>
            <h2 className="font-display text-lg font-semibold text-[#17252C]">
              1. Information We Collect
            </h2>
            <p className="mt-2">
              We collect your <code>@nitj.ac.in</code> email for verification
              and account security, plus profile information you choose to
              provide (name, branch, academic year, introduction, interests, and
              study preferences). We do not collect phone numbers or track your
              live GPS location.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-[#17252C]">
              2. What Other Students Can See
            </h2>
            <p className="mt-2">
              Your institutional email address is never displayed publicly.
              Optional details—such as your availability note, study session
              participation, music/movie preferences, and optional Instagram
              handle—are governed by granular privacy toggles in your Settings.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-[#17252C]">
              3. Private Messaging &amp; Moderation Access
            </h2>
            <p className="mt-2">
              Private one-to-one messages are restricted by Row Level Security
              exclusively to the two mutually connected participants.
              Administrators do not have unrestricted access to private message
              threads.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-[#17252C]">
              4. Deactivation &amp; Account Deletion
            </h2>
            <p className="mt-2">
              You can pause discovery, deactivate your account, or submit an
              account deletion request directly from your account settings.
              Deletion requests immediately remove your profile from discovery.
            </p>
          </section>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
