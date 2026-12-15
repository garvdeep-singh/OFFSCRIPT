import { NextResponse, type NextRequest } from "next/server";
import { requireApiActor } from "@/lib/auth/guards";
import type { ConnectionIntention, StudyStyle } from "@/lib/domain/types";

export async function GET(request: NextRequest) {
  const auth = await requireApiActor({ requireOnboarded: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const sp = request.nextUrl.searchParams;
  const result = await auth.repo.getDiscoveryFeed(auth.actor.userId, {
    search: sp.get("search") || undefined,
    branchId: sp.get("branchId") || undefined,
    academicYearId: sp.get("academicYearId") || undefined,
    interestId: sp.get("interestId") || undefined,
    studyStyle: (sp.get("studyStyle") as StudyStyle) || undefined,
    intention: (sp.get("intention") as ConnectionIntention) || undefined,
    availabilityOnly: sp.get("availabilityOnly") === "true",
    page: Number(sp.get("page") || "1"),
    pageSize: Number(sp.get("pageSize") || "12"),
  });

  return NextResponse.json(result);
}
