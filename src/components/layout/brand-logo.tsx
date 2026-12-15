import Link from "next/link";
import { cn } from "@/lib/utils";

export function BrandLogo({
  href = "/",
  className,
  showTagline = false,
}: {
  href?: string;
  className?: string;
  showTagline?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5 group", className)}
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#17252C] text-[#F5F3EE] font-display text-sm font-bold tracking-tight transition-transform group-hover:scale-[1.03]">
        O.
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-base font-bold tracking-tight text-[#17252C]">
          OFFSCRIPT
        </span>
        {showTagline && (
          <span className="text-[11px] text-[#737C7D] mt-0.5">
            Meet beyond your circle.
          </span>
        )}
      </span>
    </Link>
  );
}
