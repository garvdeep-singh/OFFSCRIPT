export function HeroIllustration() {
  return (
    <div className="relative rounded-3xl border border-[#E3DFD6] bg-white p-6 sm:p-8 shadow-[0_14px_40px_-16px_rgba(23,37,44,0.12)]">
      <div className="flex items-center justify-between border-b border-[#F0EDE5] pb-4">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#A8B9A8]" />
          <span className="text-xs font-medium text-[#737C7D]">
            Central Library · Evening Study Window
          </span>
        </div>
        <span className="rounded-full bg-[#EFEBF7] px-2.5 py-0.5 text-[11px] font-medium text-[#17252C]">
          @nitj.ac.in verified
        </span>
      </div>

      {/* Editorial abstract campus library & connection composition */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl bg-[#F5F3EE] p-4 border border-[#E6E1D8]">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-[#A8B9A8] flex items-center justify-center font-display text-xs font-bold text-[#17252C]">
              CS
            </div>
            <div>
              <p className="text-sm font-semibold text-[#17252C]">
                Silent study · 90 min
              </p>
              <p className="text-xs text-[#737C7D]">Central Library</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] text-[#263238] border border-[#E3DFD6]">
              Indie Music
            </span>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] text-[#263238] border border-[#E3DFD6]">
              Systems
            </span>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] text-[#263238] border border-[#E3DFD6]">
              Fiction
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-[#F1EEF7] p-4 border border-[#DFD8EE]">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-[#DAD3E8] flex items-center justify-center font-display text-xs font-bold text-[#17252C]">
              EC
            </div>
            <div>
              <p className="text-sm font-semibold text-[#17252C]">
                Coffee &amp; chapters
              </p>
              <p className="text-xs text-[#737C7D]">Reading Room</p>
            </div>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-[#263238]">
            &ldquo;Working through problem sets for an hour, then grabbing chai.&rdquo;
          </p>
        </div>
      </div>

      {/* Minimal book-aisle graphic strip */}
      <div className="mt-5 flex items-center justify-between rounded-2xl bg-[#17252C] px-5 py-4 text-[#F5F3EE]">
        <div>
          <p className="text-xs uppercase tracking-wider text-[#A8B9A8]">
            Mutual Consent First
          </p>
          <p className="mt-0.5 text-sm font-medium">
            Good things happen between chapters.
          </p>
        </div>
        <svg
          width="48"
          height="32"
          viewBox="0 0 48 32"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <rect x="2" y="4" width="10" height="24" rx="2" fill="#A8B9A8" />
          <rect x="15" y="7" width="9" height="21" rx="2" fill="#DAD3E8" />
          <rect x="27" y="2" width="10" height="26" rx="2" fill="#F5F3EE" fillOpacity="0.85" />
          <circle cx="42" cy="16" r="4" fill="#A8B9A8" />
        </svg>
      </div>
    </div>
  );
}
