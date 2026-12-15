import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { getSessionActor } from "@/lib/data";

export const metadata = {
  title: "Terms of Service",
};

export default async function TermsPage() {
  const actor = await getSessionActor();

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F3EE]">
      <PublicHeader isAuthenticated={Boolean(actor)} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="font-display text-3xl font-bold text-[#17252C]">
          Terms of Service
        </h1>
        <p className="mt-2 text-sm text-[#737C7D]">
          Effective for NIT Jalandhar Campus Launch
        </p>

        <div className="mt-8 space-y-6 rounded-2xl border border-[#E3DFD6] bg-white p-6 sm:p-8 text-sm leading-relaxed text-[#263238]">
          <section>
            <h2 className="font-display text-lg font-semibold text-[#17252C]">
              1. Campus Eligibility
            </h2>
            <p className="mt-2">
              OFFSCRIPT is currently restricted to active students of Dr B R
              Ambedkar National Institute of Technology Jalandhar. You must
              register with and verify a valid institutional email ending in{" "}
              <code>@nitj.ac.in</code>. Impersonation or registering on behalf
              of another person is prohibited.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-[#17252C]">
              2. Respectful Conduct &amp; Mutual Consent
            </h2>
            <p className="mt-2">
              Students may connect for study sessions, friendships, or organic
              campus conversations. Harassment, unwanted advances after being
              declined, spam, scraping, or abusive behaviour results in
              warnings, temporary suspension, or permanent removal.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-[#17252C]">
              3. Study Sessions &amp; Offline Meetups
            </h2>
            <p className="mt-2">
              OFFSCRIPT provides tools to coordinate sessions in approved public
              campus spaces. You are responsible for your personal conduct and
              safety when meeting offline. Always respect venue etiquette and
              other participants&apos; boundaries.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-[#17252C]">
              4. Account Suspension &amp; Termination
            </h2>
            <p className="mt-2">
              You may deactivate or request deletion of your account at any time
              from Settings. Campus moderators may suspend or ban accounts that
              violate our Community Guidelines, with actions logged in an audit
              trail.
            </p>
          </section>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
