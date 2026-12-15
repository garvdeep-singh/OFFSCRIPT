import Link from "next/link";
import { BrandLogo } from "./brand-logo";
import { Button } from "@/components/ui/button";

export function PublicHeader({ isAuthenticated = false }: { isAuthenticated?: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#E3DFD6]/80 bg-[#F5F3EE]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <BrandLogo href="/" />

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#263238]"
        >
          <Link href="/#how-it-works" className="hover:text-[#17252C] transition-colors">
            How it works
          </Link>
          <Link href="/#study-sessions" className="hover:text-[#17252C] transition-colors">
            Study sessions
          </Link>
          <Link href="/#safety" className="hover:text-[#17252C] transition-colors">
            Safety
          </Link>
          <Link href="/#faq" className="hover:text-[#17252C] transition-colors">
            FAQ
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          {isAuthenticated ? (
            <Link href="/discover">
              <Button size="sm">Open app</Button>
            </Link>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Log in
                </Button>
              </Link>
              <Link href="/signup">
                <Button size="sm">Find your people</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
