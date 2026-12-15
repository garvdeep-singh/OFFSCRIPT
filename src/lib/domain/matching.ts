import type {
  CompatibilityBreakdown,
  PublicProfile,
  StudySession,
  StudyStyle,
} from "./types";

export interface MatchWeights {
  sharedInterests: number;
  availability: number;
  studyPreference: number;
  academicOverlap: number;
}

export const DEFAULT_MATCH_WEIGHTS: MatchWeights = {
  sharedInterests: 0.35,
  availability: 0.3,
  studyPreference: 0.2,
  academicOverlap: 0.15,
};

function intersectStrings(a: string[], b: string[]): string[] {
  const setB = new Set(b.map((x) => x.toLowerCase()));
  return a.filter((item) => setB.has(item.toLowerCase()));
}

/**
 * Transparent, explainable rule-based compatibility score used only to order
 * discovery recommendations. Never used for sensitive inferences.
 */
export function calculateCompatibility(
  viewer: PublicProfile,
  candidate: PublicProfile,
  weights: MatchWeights = DEFAULT_MATCH_WEIGHTS
): CompatibilityBreakdown {
  const viewerInterestNames = viewer.interests.map((i) => i.name);
  const candidateInterestNames = candidate.interests.map((i) => i.name);
  const sharedInterestNames = intersectStrings(
    viewerInterestNames,
    candidateInterestNames
  );

  const unionInterestCount = new Set([
    ...viewerInterestNames.map((n) => n.toLowerCase()),
    ...candidateInterestNames.map((n) => n.toLowerCase()),
  ]).size;

  const sharedInterestsRatio =
    unionInterestCount > 0
      ? Math.min(1, sharedInterestNames.length / Math.min(3, unionInterestCount))
      : 0;

  // Availability overlap (respects privacy flag)
  const canCompareAvailability =
    candidate.preferences?.showAvailability !== false;
  let availabilityRatio = 0;
  let matchingTimings: string[] = [];
  if (canCompareAvailability) {
    matchingTimings = intersectStrings(
      viewer.preferredStudyTimings,
      candidate.preferredStudyTimings
    );
    const slotOverlap = viewer.availabilitySlots.filter((vs) =>
      candidate.availabilitySlots.some(
        (cs) =>
          cs.day.toLowerCase() === vs.day.toLowerCase() &&
          cs.window.toLowerCase() === vs.window.toLowerCase()
      )
    );
    if (slotOverlap.length > 0) {
      availabilityRatio = 1;
    } else if (matchingTimings.length > 0) {
      availabilityRatio = Math.min(1, matchingTimings.length / 2);
    } else if (
      viewer.preferredStudyTimings.length === 0 ||
      candidate.preferredStudyTimings.length === 0
    ) {
      availabilityRatio = 0.25;
    }
  }

  // Study preference compatibility (style, location, intentions)
  let studyPrefPoints = 0;
  if (
    viewer.preferredStudyStyle &&
    candidate.preferredStudyStyle &&
    viewer.preferredStudyStyle === candidate.preferredStudyStyle
  ) {
    studyPrefPoints += 0.5;
  }
  if (
    viewer.preferredStudyLocationId &&
    candidate.preferredStudyLocationId &&
    viewer.preferredStudyLocationId === candidate.preferredStudyLocationId
  ) {
    studyPrefPoints += 0.25;
  }
  const sharedIntentions = intersectStrings(
    viewer.intentions,
    candidate.intentions
  );
  if (
    sharedIntentions.length > 0 ||
    viewer.intentions.includes("open_to_anything") ||
    candidate.intentions.includes("open_to_anything")
  ) {
    studyPrefPoints += 0.25;
  }
  const studyPreferenceRatio = Math.min(1, studyPrefPoints);

  // Academic / subject overlap (plus gentle cross-circle bonus when years/branches complement)
  let academicRatio = 0.3;
  if (viewer.branchId && candidate.branchId) {
    academicRatio = viewer.branchId === candidate.branchId ? 0.75 : 0.45;
  }
  if (viewer.academicYearId && candidate.academicYearId) {
    academicRatio +=
      viewer.academicYearId === candidate.academicYearId ? 0.25 : 0.15;
  }
  academicRatio = Math.min(1, academicRatio);

  const sharedInterestsScore = Math.round(
    sharedInterestsRatio * weights.sharedInterests * 100
  );
  const availabilityScore = Math.round(
    availabilityRatio * weights.availability * 100
  );
  const studyPreferenceScore = Math.round(
    studyPreferenceRatio * weights.studyPreference * 100
  );
  const academicOverlapScore = Math.round(
    academicRatio * weights.academicOverlap * 100
  );

  const score = Math.min(
    100,
    sharedInterestsScore +
      availabilityScore +
      studyPreferenceScore +
      academicOverlapScore
  );

  const reasons: string[] = [];
  if (sharedInterestNames.length > 0) {
    reasons.push(
      `Shared interests: ${sharedInterestNames.slice(0, 3).join(", ")}`
    );
  }
  if (matchingTimings.length > 0) {
    reasons.push(`Overlapping study times (${matchingTimings[0]})`);
  }
  if (
    viewer.preferredStudyStyle &&
    viewer.preferredStudyStyle === candidate.preferredStudyStyle
  ) {
    reasons.push("Same preferred study vibe");
  }
  if (
    viewer.branchId &&
    candidate.branchId &&
    viewer.branchId !== candidate.branchId
  ) {
    reasons.push("Outside your usual branch circle");
  }

  return {
    score,
    sharedInterestsScore,
    availabilityScore,
    studyPreferenceScore,
    academicOverlapScore,
    sharedInterestNames,
    reasons,
  };
}

export interface RouletteCriteria {
  timeMode: "now" | "later_today" | "this_week";
  sessionType: StudyStyle;
  durationMinutes: number;
  subject?: string;
  groupPreference: "individual" | "group" | "either";
}

export function scoreRouletteStudent(
  viewer: PublicProfile,
  candidate: PublicProfile,
  criteria: RouletteCriteria
): { score: number; matchReasons: string[] } {
  const base = calculateCompatibility(viewer, candidate);
  let bonus = 0;
  const matchReasons = [...base.reasons];

  const prefs = candidate.preferences;
  if (prefs?.rouletteSessionType === criteria.sessionType) {
    bonus += 18;
    matchReasons.unshift("Matches your selected session vibe");
  } else if (candidate.preferredStudyStyle === criteria.sessionType) {
    bonus += 12;
  }

  if (
    criteria.timeMode === "now" &&
    prefs?.rouletteWindow === "now"
  ) {
    bonus += 15;
    matchReasons.unshift("Opted in for right now");
  } else if (
    criteria.timeMode === "later_today" &&
    (prefs?.rouletteWindow === "today_evening" || prefs?.rouletteWindow === "now")
  ) {
    bonus += 12;
  }

  if (criteria.subject && criteria.subject.trim().length > 0) {
    const subj = criteria.subject.trim().toLowerCase();
    const candidateText = [
      prefs?.rouletteSubject ?? "",
      candidate.bio,
      ...candidate.interests.map((i) => i.name),
    ]
      .join(" ")
      .toLowerCase();
    if (candidateText.includes(subj)) {
      bonus += 15;
      matchReasons.unshift(`Subject alignment: ${criteria.subject.trim()}`);
    }
  }

  return {
    score: Math.min(100, Math.round(base.score * 0.65 + bonus)),
    matchReasons: Array.from(new Set(matchReasons)).slice(0, 4),
  };
}

export function scoreRouletteSession(
  session: StudySession,
  criteria: RouletteCriteria
): { score: number; matchReasons: string[] } {
  let score = 45;
  const matchReasons: string[] = [];

  if (session.sessionType === criteria.sessionType) {
    score += 25;
    matchReasons.push("Matches your preferred session style");
  }

  const seatsLeft = session.maxParticipants - session.confirmedCount;
  if (seatsLeft > 0) {
    score += 10;
    matchReasons.push(`${seatsLeft} seat${seatsLeft === 1 ? "" : "s"} open`);
  }

  if (
    criteria.subject &&
    session.subjectTag &&
    session.subjectTag.toLowerCase().includes(criteria.subject.toLowerCase())
  ) {
    score += 20;
    matchReasons.push(`Topic: ${session.subjectTag}`);
  }

  return { score: Math.min(100, score), matchReasons };
}
