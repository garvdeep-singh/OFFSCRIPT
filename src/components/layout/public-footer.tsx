import Link from "next/link";
import { BrandLogo } from "./brand-logo";

export function PublicFooter() {
  return (
    <footer className="border-t border-[#E3DFD6] bg-[#EFECE5] text-[#263238]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <BrandLogo showTagline />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#737C7D]">
              Good things happen when you step outside your usual circle. Built
              exclusively for verified students at NIT Jalandhar.
            </p>
            <p className="mt-3 text-xs text-[#737C7D]">
              Requires a verified <span className="font-medium text-[#17252C]">@nitj.ac.in</span> institutional email.
            </p>
          </div>

          <div>
            <h4 className="font-display text-xs font-semibold uppercase tracking-wider text-[#737C7D]">
              Community &amp; Safety
            </h4>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li>
                <Link href="/community-guidelines" className="hover:text-[#17252C] underline-offset-4 hover:underline">
                  Community Guidelines
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#17252C] underline-offset-4 hover:underline">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#17252C] underline-offset-4 hover:underline">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-xs font-semibold uppercase tracking-wider text-[#737C7D]">
              Contact &amp; Support
            </h4>
            <ul className="mt-3 space-y-2.5 text-sm text-[#737C7D]">
              <li>
                <Link href="/community-guidelines#support" className="text-[#263238] hover:text-[#17252C] underline-offset-4 hover:underline">
                  Safety &amp; Help Desk
                </Link>
              </li>
              <li>Campus support: support@offscript.campus</li>
              <li>Dr B R Ambedkar NIT Jalandhar, Punjab</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-[#E3DFD6] pt-6 text-xs text-[#737C7D]">
          <p>© {new Date().getFullYear()} OFFSCRIPT. Meet beyond your circle.</p>
          <p>Same campus. Different circles. New connections.</p>
        </div>
      </div>
    </footer>
  );
}
