import { NextResponse } from "next/server";
import { getDataBackendMode } from "@/lib/supabase/config";
import { localGetSessionActor, localRepo } from "@/lib/data/local-store";
import { supabaseGetSessionActor, supabaseRepo } from "@/lib/data/supabase-repo";

export async function POST(request: Request) {
  try {
    const mode = getDataBackendMode();
    if (mode === "unconfigured") {
      return NextResponse.json({ error: "Backend unconfigured." }, { status: 503 });
    }

    const body = await request.json();

    if (mode === "local") {
      if (body.token) {
        const res = await localRepo.verifyEmail(String(body.token));
        if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
        return NextResponse.json({ ok: true, verified: true });
      }
      if (body.resend) {
        const actor = await localGetSessionActor();
        if (!actor) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
        const res = await localRepo.resendVerification(actor.userId);
        if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
        return NextResponse.json({
          ok: true,
          localVerificationUrl: `/verify-email?token=${res.data!.verificationToken}`,
        });
      }
    }

    if (mode === "supabase" && body.resend) {
      const actor = await supabaseGetSessionActor();
      if (!actor) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
      const res = await supabaseRepo.resendVerification(
        actor.email,
        new URL(request.url).origin
      );
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Invalid verification action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Verification error." }, { status: 500 });
  }
}
