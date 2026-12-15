import { NextResponse, type NextRequest } from "next/server";
import { refreshSupabaseSession } from "@/lib/supabase/middleware";
import { isLocalBackendEnabled, isSupabaseConfigured } from "@/lib/supabase/config";

const PROTECTED_PREFIXES = [
  "/onboarding",
  "/discover",
  "/study-sessions",
  "/study-roulette",
  "/matches",
  "/messages",
  "/notifications",
  "/profile",
  "/settings",
  "/admin",
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isLocalBackendEnabled()) {
    const hasCookie = Boolean(request.cookies.get("offscript_local_session")?.value);
    if (isProtected && !hasCookie) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  if (isSupabaseConfigured()) {
    const { response, userId } = await refreshSupabaseSession(request);
    if (isProtected && !userId) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  // Unconfigured backend: block access to protected routes cleanly
  if (isProtected) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|avatars/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
