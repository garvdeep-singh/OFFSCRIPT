import { NextResponse } from "next/server";
import { signupSchema } from "@/lib/domain/validation";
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
            "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid signup input." },
        { status: 400 }
      );
    }

    const origin = new URL(request.url).origin;

    if (mode === "local") {
      const res = await localRepo.signUp(parsed.data);
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
      return NextResponse.json({
        ok: true,
        localVerificationUrl: `/verify-email?token=${res.data!.verificationToken}`,
      });
    }

    const res = await supabaseRepo.signUp({ ...parsed.data, origin });
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to process registration." },
      { status: 500 }
    );
  }
}
