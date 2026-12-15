"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const FAQ_ITEMS = [
  {
    q: "Who can join OFFSCRIPT right now?",
    a: "OFFSCRIPT is launching exclusively for students of Dr B R Ambedkar National Institute of Technology Jalandhar (NIT Jalandhar). Registration requires verifying an active @nitj.ac.in institutional email address.",
  },
  {
    q: "Is OFFSCRIPT a dating app?",
    a: "No. OFFSCRIPT is a campus social discovery and study-partner community. You can look for quiet library focus partners, group study sessions, or friendships across branches. Meaningful connections can grow naturally without dating-app pressure.",
  },
  {
    q: "How is my privacy protected?",
    a: "Your institutional email is strictly for verification and is never shown to other students. You control whether your availability, study sessions, or optional Instagram handle are visible, and you can opt out of discovery, block, or report anyone at any time.",
  },
  {
    q: "What is Study Roulette?",
    a: "Study Roulette matches you with fellow opted-in students or open campus study sessions for a time window and study style you pick. Nothing is revealed automatically—every connection or session invite still requires mutual consent.",
  },
  {
    q: "Where do study sessions take place?",
    a: "Sessions are anchored to public, campus-approved spaces such as the Central Library, Reading Room, and Campus Commons so every meetup stays welcoming and comfortable.",
  },
];

export function FaqAccordion() {
  const [openIdx, setOpenIdx] = React.useState<number | null>(0);

  return (
    <div className="divide-y divide-[#E3DFD6] rounded-2xl border border-[#E3DFD6] bg-white">
      {FAQ_ITEMS.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-[#FAF9F6] cursor-pointer"
            >
              <span className="font-display text-base font-medium text-[#17252C]">
                {item.q}
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-[#737C7D] transition-transform duration-200",
                  isOpen && "rotate-180"
                )}
              />
            </button>
            {isOpen && (
              <div className="px-6 pb-5 text-sm leading-relaxed text-[#737C7D]">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
