import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";
import { rouletteQuerySchema } from "@/lib/domain/validation";

export async function POST(request: Request) {
  const auth = await requireApiActor({ requireOnboarded: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = await request.json();
  const parsed = rouletteQuerySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid roulette criteria." },
      { status: 400 }
    );
  }
  const matches = await auth.repo.findRouletteMatches(
    auth.actor.userId,
    parsed.data
  );
  return NextResponse.json(matches);
}
