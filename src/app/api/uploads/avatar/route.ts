import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";

export async function POST(request: Request) {
  const auth = await requireApiActor({ requireOnboarded: false });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const res = await auth.repo.uploadAvatar(
      auth.actor.userId,
      buffer,
      file.type,
      file.name
    );

    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }

    return NextResponse.json({ ok: true, avatarUrl: res.data!.avatarUrl });
  } catch {
    return NextResponse.json(
      { error: "Unable to upload avatar." },
      { status: 500 }
    );
  }
}
