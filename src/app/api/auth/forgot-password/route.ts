import { NextResponse } from "next/server";
import { forgotPasswordSchema } from "@/lib/domain/validation";
import { getDataBackendMode } from "@/lib/supabase/config";
import { localRepo } from "@/lib/data/local-store";
import { supabaseRepo } from "@/lib/data/supabase-repo";

export async function POST(request: Request) {
  try {
    const mode = getDataBackendMode();
    if (mode === "unconfigured") {
      return NextResponse.json({ error: "Backend unconfigured." }, { status: 503 });
    }
    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid email." },
        { status: 400 }
      );
    }

    if (mode === "local") {
      const res = await localRepo.requestPasswordReset(parsed.data.email);
      return NextResponse.json({
        ok: true,
        localResetUrl: res.data?.resetToken
          ? `/reset-password?token=${res.data.resetToken}`
          : undefined,
      });
    }

    await supabaseRepo.requestPasswordReset(
      parsed.data.email,
      new URL(request.url).origin
    );
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Request failed." }, { status: 500 });
  }
}
