"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ADMIN_LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/sessions", label: "Sessions" },
  { href: "/admin/settings", label: "Campus Config" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-[#E3DFD6] pb-4 mb-6">
      {ADMIN_LINKS.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "rounded-xl px-3.5 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-[#17252C] text-[#F5F3EE]"
                : "bg-white border border-[#E3DFD6] text-[#263238] hover:bg-[#FAF9F6]"
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </div>
  );
}
