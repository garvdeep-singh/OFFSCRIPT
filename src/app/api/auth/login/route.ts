import { NextResponse } from "next/server";
import { loginSchema } from "@/lib/domain/validation";
import { getDataBackendMode } from "@/lib/supabase/config";
import { localRepo } from "@/lib/data/local-store";
import { supabaseRepo } from "@/lib/data/supabase-repo";

export async function POST(request: Request) {
  try {
    const mode = getDataBackendMode();
    if (mode === "unconfigured") {
      return NextResponse.json(
        {
          error:
            "Supabase is not configured. Add credentials to .env.local first.",
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid login details." },
        { status: 400 }
      );
    }

    const res =
      mode === "local"
        ? await localRepo.signIn(parsed.data)
        : await supabaseRepo.signIn(parsed.data);

    if (!res.ok || !res.data) {
      return NextResponse.json(
        { error: res.error ?? "Login failed." },
        { status: 401 }
      );
    }

    const nextPath = !res.data.emailVerified
      ? "/verify-email"
      : !res.data.profile?.onboardingCompleted
        ? "/onboarding"
        : "/discover";

    return NextResponse.json({ ok: true, nextPath });
  } catch {
    return NextResponse.json(
      { error: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
