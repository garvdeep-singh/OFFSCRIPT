import { NextResponse } from "next/server";
import { signOutCurrentActor } from "@/lib/data";

export async function POST() {
  await signOutCurrentActor();
  return NextResponse.json({ ok: true });
}
