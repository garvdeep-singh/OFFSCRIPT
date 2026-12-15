import { NextResponse } from "next/server";
import { resetPasswordSchema } from "@/lib/domain/validation";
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
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid password." },
        { status: 400 }
      );
    }

    if (mode === "local") {
      if (!body.token) {
        return NextResponse.json({ error: "Missing reset token." }, { status: 400 });
      }
      const res = await localRepo.resetPassword(
        String(body.token),
        parsed.data.password
      );
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    const res = await supabaseRepo.resetPassword(parsed.data.password);
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Password reset failed." }, { status: 500 });
  }
}
