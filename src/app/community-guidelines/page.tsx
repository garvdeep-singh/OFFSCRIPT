import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { getSessionActor } from "@/lib/data";

export const metadata = {
  title: "Community Guidelines & Safety",
};

export default async function CommunityGuidelinesPage() {
  const actor = await getSessionActor();

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F3EE]">
      <PublicHeader isAuthenticated={Boolean(actor)} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="font-display text-3xl font-bold text-[#17252C]">
          Community Guidelines &amp; Campus Safety
        </h1>
        <p className="mt-2 text-sm text-[#737C7D]">
          Practical norms that keep OFFSCRIPT welcoming, respectful, and safe.
        </p>

        <div className="mt-8 space-y-6 rounded-2xl border border-[#E3DFD6] bg-white p-6 sm:p-8 text-sm leading-relaxed text-[#263238]">
          <section>
            <h2 className="font-display text-lg font-semibold text-[#17252C]">
              1. Step outside your circle with kindness
            </h2>
            <p className="mt-2">
              Treat everyone across branches, batches, and backgrounds with
              courtesy. A declined connection request or silent study preference
              is a clear boundary—respect it immediately.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-[#17252C]">
              2. Offline Meetup Safety Checklist
            </h2>
            <ul className="mt-2 list-disc pl-5 space-y-1.5">
              <li>
                Always meet in public campus spaces such as the Central Library,
                Reading Room, or open campus commons.
              </li>
              <li>
                Keep personal details (phone numbers, hostel room numbers)
                private until you genuinely trust someone.
              </li>
              <li>
                You can leave a study session or cancel a meetup at any time if
                your schedule or comfort changes.
              </li>
              <li>
                For first-time 1-on-1 meetups, consider letting a close friend
                know where on campus you are studying.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-[#17252C]">
              3. Zero Tolerance for Harassment or Fake Profiles
            </h2>
            <p className="mt-2">
              Harassment, unwanted advances, impersonation, spam, or
              inappropriate behaviour can be reported from any profile, message,
              or study session. Blocking someone immediately hides you from one
              another and stops all messaging.
            </p>
          </section>

          <section id="support">
            <h2 className="font-display text-lg font-semibold text-[#17252C]">
              4. Contact &amp; Support
            </h2>
            <p className="mt-2">
              Need help with verification, moderation, or a safety concern? Reach
              the campus moderation team at{" "}
              <span className="font-medium text-[#17252C]">
                support@offscript.campus
              </span>{" "}
              or submit an in-app report from any profile or session page.
            </p>
          </section>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
