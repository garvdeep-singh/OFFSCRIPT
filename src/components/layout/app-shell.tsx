"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  Compass,
  HelpCircle,
  HeartHandshake,
  LogOut,
  MessageSquare,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandLogo } from "./brand-logo";
import { Avatar } from "@/components/ui/avatar";
import type { PublicProfile } from "@/lib/domain/types";

interface AppShellProps {
  children: React.ReactNode;
  profile: PublicProfile;
  isAdmin: boolean;
  unreadNotifications: number;
  unreadMessages: number;
  isLocalDemoMode?: boolean;
}

export function AppShell({
  children,
  profile,
  isAdmin,
  unreadNotifications,
  unreadMessages,
  isLocalDemoMode = false,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = React.useState(false);

  const navItems = [
    { href: "/discover", label: "Discover", icon: Compass },
    { href: "/study-sessions", label: "Study Sessions", icon: BookOpen },
    { href: "/study-roulette", label: "Study Roulette", icon: Sparkles },
    { href: "/matches", label: "Matches", icon: HeartHandshake },
    {
      href: "/messages",
      label: "Messages",
      icon: MessageSquare,
      badge: unreadMessages,
    },
    { href: "/profile", label: "My Profile", icon: User },
  ];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#F5F3EE] pb-20 md:pb-0">
      {isLocalDemoMode && (
        <div className="bg-[#17252C] text-[#F5F3EE] px-4 py-1.5 text-center text-xs">
          Local development backend active (<code>OFFSCRIPT_DATA_BACKEND=local</code>). Connect Supabase credentials in <code>.env.local</code> for production.
        </div>
      )}

      {/* Desktop & Mobile Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#E3DFD6] bg-[#F5F3EE]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandLogo href="/discover" />

          {/* Desktop Navigation */}
          <nav
            aria-label="Authenticated navigation"
            className="hidden lg:flex items-center gap-1"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-[#17252C] text-[#F5F3EE]"
                      : "text-[#263238] hover:bg-[#E9E5DC]"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={cn(
                        "ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold",
                        active
                          ? "bg-[#DAD3E8] text-[#17252C]"
                          : "bg-[#17252C] text-[#F5F3EE]"
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            <Link
              href="/notifications"
              aria-label="Notifications"
              className={cn(
                "relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#E3DFD6] bg-white text-[#17252C] hover:bg-[#F9F8F5] transition-colors",
                pathname.startsWith("/notifications") && "ring-2 ring-[#17252C]/20"
              )}
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B84A39] px-1 text-[10px] font-semibold text-white">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </Link>

            {isAdmin && (
              <Link
                href="/admin"
                className={cn(
                  "hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#C6D4C6] bg-[#E9EFE9] px-3 py-1.5 text-xs font-medium text-[#17252C] hover:bg-[#DCE7DC] transition-colors",
                  pathname.startsWith("/admin") && "ring-2 ring-[#17252C]/25"
                )}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-label="Account menu"
                className="flex items-center gap-2 rounded-xl border border-[#E3DFD6] bg-white p-1 pr-2.5 hover:bg-[#F9F8F5] transition-colors cursor-pointer"
              >
                <Avatar src={profile.avatarUrl} name={profile.fullName} size="sm" />
                <span className="hidden sm:inline text-xs font-medium text-[#17252C] max-w-[110px] truncate">
                  {profile.fullName.replace("[Demo] ", "")}
                </span>
              </button>

              {menuOpen && (
                <div
                  onMouseLeave={() => setMenuOpen(false)}
                  className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#E3DFD6] bg-white p-1.5 shadow-xl z-50"
                >
                  <div className="px-3 py-2 border-b border-[#F0EDE5]">
                    <p className="text-xs font-semibold text-[#17252C] truncate">
                      {profile.fullName}
                    </p>
                    <p className="text-[11px] text-[#737C7D]">
                      {profile.branchCode ?? "NITJ"} · {profile.academicYearLabel ?? "Student"}
                    </p>
                  </div>
                  <Link
                    href="/profile"
                    onClick={() => setMenuOpen(false)}
                    className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#263238] hover:bg-[#F5F3EE]"
                  >
                    <User className="h-4 w-4 text-[#737C7D]" />
                    My Profile
                  </Link>
                  <Link
                    href="/settings"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#263238] hover:bg-[#F5F3EE]"
                  >
                    <Settings className="h-4 w-4 text-[#737C7D]" />
                    Settings
                  </Link>
                  <Link
                    href="/settings#safety"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#263238] hover:bg-[#F5F3EE]"
                  >
                    <Shield className="h-4 w-4 text-[#737C7D]" />
                    Safety &amp; privacy
                  </Link>
                  <Link
                    href="/community-guidelines"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#263238] hover:bg-[#F5F3EE]"
                  >
                    <HelpCircle className="h-4 w-4 text-[#737C7D]" />
                    Help &amp; guidelines
                  </Link>
                  {isAdmin && (
                    <Link
                      href="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#17252C] font-medium hover:bg-[#E9EFE9]"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      Admin dashboard
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#B84A39] hover:bg-[#FBF1EE] cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-[#E3DFD6] bg-white/95 backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-5 h-16">
          {[
            { href: "/discover", label: "Discover", icon: Compass },
            { href: "/study-sessions", label: "Sessions", icon: BookOpen },
            { href: "/study-roulette", label: "Roulette", icon: Sparkles },
            { href: "/matches", label: "Matches", icon: HeartHandshake },
            {
              href: "/messages",
              label: "Messages",
              icon: MessageSquare,
              badge: unreadMessages,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
                  active ? "text-[#17252C]" : "text-[#737C7D]"
                )}
              >
                <span
                  className={cn(
                    "relative flex h-7 w-10 items-center justify-center rounded-full",
                    active && "bg-[#ECE9E1]"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#B84A39]" />
                  )}
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
