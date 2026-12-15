import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Compass,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FaqAccordion } from "@/components/marketing/faq-accordion";
import { HeroIllustration } from "@/components/marketing/hero-illustration";
import { getSessionActor } from "@/lib/data";

export default async function HomePage() {
  const actor = await getSessionActor();

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F3EE]">
      <PublicHeader isAuthenticated={Boolean(actor)} />

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 md:pt-20 md:pb-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Badge variant="sage" className="mb-5">
                Exclusively for NIT Jalandhar (@nitj.ac.in)
              </Badge>

              <h1 className="font-display text-4xl font-bold tracking-tight text-[#17252C] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
                Your next favourite person might be studying in the next aisle.
              </h1>

              <p className="mt-5 max-w-xl text-base sm:text-lg leading-relaxed text-[#737C7D]">
                Meet people from your campus. Find your study partner. Make
                unexpected connections.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link href={actor ? "/discover" : "/signup"}>
                  <Button size="lg" className="gap-2">
                    Find your people
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="#how-it-works">
                  <Button variant="outline" size="lg">
                    How it works
                  </Button>
                </Link>
              </div>

              <p className="mt-6 text-xs text-[#737C7D]">
                Same campus. Different circles. New connections.
              </p>
            </div>

            <div className="lg:col-span-5">
              <HeroIllustration />
            </div>
          </div>
        </section>

        {/* Philosophy Banner */}
        <section className="border-y border-[#E3DFD6] bg-white">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 grid gap-6 md:grid-cols-3">
            <div>
              <p className="font-display text-lg font-semibold text-[#17252C]">
                Good things happen between chapters.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#737C7D]">
                College life gets boxed into the same hostels, labs, and friend
                groups. OFFSCRIPT gives you an easy reason to sit at a new table.
              </p>
            </div>
            <div>
              <p className="font-display text-lg font-semibold text-[#17252C]">
                A little studying. A little talking. Maybe a new friendship.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#737C7D]">
                Start with a quiet 60-minute library session or shared music and
                book tastes—without awkward cold DMs or swipe fatigue.
              </p>
            </div>
            <div>
              <p className="font-display text-lg font-semibold text-[#17252C]">
                Good things happen when you step outside your usual circle.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#737C7D]">
                Discover students across every NITJ branch and academic year,
                always at your own pace and with explicit consent.
              </p>
            </div>
          </div>
        </section>

        {/* How OFFSCRIPT works */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-22">
          <div className="max-w-2xl">
            <Badge variant="lavender">How OFFSCRIPT works</Badge>
            <h2 className="mt-3 font-display text-3xl font-bold text-[#17252C]">
              Simple, campus-verified, and built around real life.
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Verify your @nitj.ac.in email",
                desc: "Every member confirms ownership of their NIT Jalandhar email address before entering. Your email stays private.",
              },
              {
                step: "02",
                title: "Share how you study & what you care about",
                desc: "Add your branch, year, interests, preferred library vibe, and whether you are looking for study partners, friends, or social connections.",
              },
              {
                step: "03",
                title: "Connect by mutual consent",
                desc: "Send a thoughtful connection request, try Study Roulette, or join an open campus study session. Conversations unlock only when both students say yes.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-[#E3DFD6] bg-white p-6"
              >
                <span className="font-display text-xs font-bold tracking-widest text-[#737C7D]">
                  STEP {item.step}
                </span>
                <h3 className="mt-3 font-display text-lg font-semibold text-[#17252C]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#737C7D]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Core Pillars */}
        <section id="study-sessions" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 md:pb-24">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-3xl border border-[#E3DFD6] bg-white p-8">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E9EFE9] text-[#17252C]">
                <Compass className="h-5 w-5" />
              </div>
              <h3 className="mt-5 font-display text-2xl font-semibold text-[#17252C]">
                Study partner &amp; social discovery
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#737C7D]">
                Filter students by branch, academic year, shared interests, study
                style, or open hours. Discoveries highlight what you have in
                common—never superficial gimmicks.
              </p>
            </div>

            <div className="rounded-3xl border border-[#E3DFD6] bg-white p-8">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFEBF7] text-[#17252C]">
                <Users className="h-5 w-5" />
              </div>
              <h3 className="mt-5 font-display text-2xl font-semibold text-[#17252C]">
                Library &amp; group study sessions
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#737C7D]">
                Host or join structured campus sessions: Silent study,
                Collaborative study, Casual study &amp; conversation, Group study,
                or Coffee and study—with seat limits and optional host approval.
              </p>
            </div>

            <div className="rounded-3xl border border-[#E3DFD6] bg-white p-8">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EDE5] text-[#17252C]">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="mt-5 font-display text-2xl font-semibold text-[#17252C]">
                Study Roulette
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#737C7D]">
                Pick your time window and study vibe right now to see opted-in
                students and open sessions that fit—while keeping every invite
                strictly consent-based.
              </p>
            </div>

            <div id="safety" className="rounded-3xl border border-[#E3DFD6] bg-[#17252C] p-8 text-[#F5F3EE]">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[#A8B9A8]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-5 font-display text-2xl font-semibold text-white">
                Privacy, consent &amp; campus safety
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#D2D8D9]">
                One-click blocking, clear reporting categories, zero public email
                or phone exposure, no live-location tracking, and strong
                Row Level Security from day one.
              </p>
              <div className="mt-5 flex flex-wrap gap-3 text-xs text-[#A8B9A8]">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" /> Mutual consent messaging
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5" /> Public campus locations
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl px-4 pb-20 sm:px-6">
          <div className="text-center mb-8">
            <h2 className="font-display text-3xl font-bold text-[#17252C]">
              Frequently asked questions
            </h2>
            <p className="mt-2 text-sm text-[#737C7D]">
              Built thoughtfully for NIT Jalandhar.
            </p>
          </div>
          <FaqAccordion />
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
