import { describe, expect, it, beforeEach } from "vitest";
import {
  isAllowedInstitutionalEmail,
  normalizeInstitutionalEmail,
  onboardingSchema,
  signupSchema,
  validateAvatarFile,
} from "@/lib/domain/validation";
import {
  calculateCompatibility,
  scoreRouletteStudent,
} from "@/lib/domain/matching";
import {
  canApproveSessionParticipant,
  canCreateConnectionRequest,
  canJoinStudySession,
  checkRateLimit,
  resetRateLimitsForTests,
  validateConnectionRequestTransition,
  validateStudySessionTime,
} from "@/lib/domain/state-machines";
import type { PublicProfile } from "@/lib/domain/types";

function makeProfile(overrides: Partial<PublicProfile> = {}): PublicProfile {
  return {
    id: "user-1",
    collegeId: "col-1",
    fullName: "Test Student",
    avatarUrl: "/avatars/demo-1.svg",
    branchId: "br-cse",
    branchCode: "CSE",
    branchName: "Computer Science",
    academicYearId: "yr-3",
    academicYearLabel: "3rd Year",
    bio: "Studying distributed systems and reading fiction in the library.",
    intentions: ["study_partner"],
    interests: [
      { id: "i1", name: "Systems & Cloud", category: "academics", isActive: true },
      { id: "i2", name: "Indie Music", category: "culture", isActive: true },
    ],
    hobbies: ["Chess"],
    favouriteMusic: null,
    favouriteMovies: null,
    instagramUsername: null,
    preferredStudyTimings: ["Evening (5 PM - 8 PM)"],
    preferredStudyLocationId: "loc-lib",
    preferredStudyStyle: "silent_study",
    availabilityNote: "Weekdays 5-8 PM",
    availabilitySlots: [{ day: "Mon", window: "17:00-20:00" }],
    onboardingCompleted: true,
    emailVerified: true,
    accountStatus: "active",
    lastActiveAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("Institutional Email & Validation", () => {
  it("normalizes and accepts only @nitj.ac.in emails", () => {
    expect(normalizeInstitutionalEmail("  Aarav.CS.22@NITJ.AC.IN  ")).toBe(
      "aarav.cs.22@nitj.ac.in"
    );
    expect(isAllowedInstitutionalEmail("student@nitj.ac.in")).toBe(true);
    expect(isAllowedInstitutionalEmail("STUDENT@NITJ.AC.IN")).toBe(true);
    expect(isAllowedInstitutionalEmail("student@gmail.com")).toBe(false);
    expect(isAllowedInstitutionalEmail("student@fake-nitj.ac.in")).toBe(false);
    expect(isAllowedInstitutionalEmail("student@nitj.ac.in.evil.com")).toBe(false);
  });

  it("validates signup schema and strong password rules", () => {
    expect(
      signupSchema.safeParse({
        fullName: "Ananya",
        email: "ananya@gmail.com",
        password: "Password123",
      }).success
    ).toBe(false);

    expect(
      signupSchema.safeParse({
        fullName: "Ananya",
        email: "ananya@nitj.ac.in",
        password: "weak",
      }).success
    ).toBe(false);

    expect(
      signupSchema.safeParse({
        fullName: "Ananya Verma",
        email: "Ananya@nitj.ac.in",
        password: "Password123",
      }).success
    ).toBe(true);
  });

  it("validates avatar mime type and file size limits", () => {
    expect(validateAvatarFile("image/jpeg", 1024 * 500).valid).toBe(true);
    expect(validateAvatarFile("image/gif", 1024 * 100).valid).toBe(false);
    expect(validateAvatarFile("image/png", 5 * 1024 * 1024).valid).toBe(false);
  });

  it("enforces required onboarding fields", () => {
    const res = onboardingSchema.safeParse({
      fullName: "Aarav",
      avatarUrl: "/avatars/demo-1.svg",
      branchId: "br-cse",
      academicYearId: "yr-3",
      bio: "Too short",
      interestIds: ["int-1"],
      intentions: ["study_partner"],
    });
    expect(res.success).toBe(false);
  });
});

describe("Matching & Compatibility Engine", () => {
  it("computes higher compatibility for shared interests, timings, and style", () => {
    const viewer = makeProfile({ id: "u1" });
    const highMatch = makeProfile({
      id: "u2",
      branchId: "br-ece",
      interests: [
        { id: "i1", name: "Systems & Cloud", category: "academics", isActive: true },
        { id: "i2", name: "Indie Music", category: "culture", isActive: true },
      ],
      preferredStudyStyle: "silent_study",
    });
    const lowMatch = makeProfile({
      id: "u3",
      branchId: "br-me",
      academicYearId: "yr-1",
      interests: [
        { id: "i9", name: "Robotics", category: "academics", isActive: true },
      ],
      preferredStudyTimings: ["Morning (9 AM - 12 PM)"],
      availabilitySlots: [],
      preferredStudyLocationId: "loc-read",
      preferredStudyStyle: "group_study",
      intentions: ["open_to_anything"],
    });

    const high = calculateCompatibility(viewer, highMatch);
    const low = calculateCompatibility(viewer, lowMatch);
    expect(high.score).toBeGreaterThan(low.score);
    expect(high.sharedInterestNames).toContain("Systems & Cloud");
  });

  it("respects showAvailability privacy preference", () => {
    const viewer = makeProfile({ id: "u1" });
    const hiddenAvail = makeProfile({
      id: "u2",
      preferences: {
        userId: "u2",
        discoverable: true,
        showAvailability: false,
        showInstagram: false,
        showStudySessions: true,
        showMusicMovies: true,
        studyRouletteOptIn: true,
        rouletteWindow: "now",
        rouletteSessionType: "silent_study",
        rouletteDurationMinutes: 60,
        rouletteGroupPreference: "individual",
        rouletteSubject: null,
        preferredBranchIds: [],
        preferredYearIds: [],
        preferredIntentions: [],
      },
    });
    const res = calculateCompatibility(viewer, hiddenAvail);
    expect(res.availabilityScore).toBe(0);
  });

  it("scores Study Roulette opted-in students with subject match", () => {
    const viewer = makeProfile({ id: "u1" });
    const candidate = makeProfile({
      id: "u2",
      preferences: {
        userId: "u2",
        discoverable: true,
        showAvailability: true,
        showInstagram: false,
        showStudySessions: true,
        showMusicMovies: true,
        studyRouletteOptIn: true,
        rouletteWindow: "now",
        rouletteSessionType: "silent_study",
        rouletteDurationMinutes: 60,
        rouletteGroupPreference: "individual",
        rouletteSubject: "Operating Systems",
        preferredBranchIds: [],
        preferredYearIds: [],
        preferredIntentions: [],
      },
    });
    const scored = scoreRouletteStudent(viewer, candidate, {
      timeMode: "now",
      sessionType: "silent_study",
      durationMinutes: 60,
      subject: "Operating Systems",
      groupPreference: "individual",
    });
    expect(scored.score).toBeGreaterThan(75);
  });
});

describe("Connection & Session State Machines", () => {
  beforeEach(() => resetRateLimitsForTests());

  it("prevents self-requests, blocked requests, and duplicates", () => {
    expect(
      canCreateConnectionRequest({
        senderId: "u1",
        receiverId: "u1",
        isBlocked: false,
        alreadyConnected: false,
        existingRequests: [],
      }).ok
    ).toBe(false);

    expect(
      canCreateConnectionRequest({
        senderId: "u1",
        receiverId: "u2",
        isBlocked: true,
        alreadyConnected: false,
        existingRequests: [],
      }).ok
    ).toBe(false);

    expect(
      canCreateConnectionRequest({
        senderId: "u1",
        receiverId: "u2",
        isBlocked: false,
        alreadyConnected: false,
        existingRequests: [{ senderId: "u2", receiverId: "u1", status: "pending" }],
      }).ok
    ).toBe(false);
  });

  it("prevents sender from accepting their own request", () => {
    const res = validateConnectionRequestTransition({
      request: { senderId: "u1", receiverId: "u2", status: "pending" },
      actorId: "u1",
      nextStatus: "accepted",
      isBlocked: false,
    });
    expect(res.ok).toBe(false);

    const cancelRes = validateConnectionRequestTransition({
      request: { senderId: "u1", receiverId: "u2", status: "pending" },
      actorId: "u1",
      nextStatus: "cancelled",
      isBlocked: false,
    });
    expect(cancelRes.ok).toBe(true);
  });

  it("rejects past study sessions and enforces capacity", () => {
    const past = validateStudySessionTime("2020-01-01", "10:00");
    expect(past.ok).toBe(false);

    const futureStartsAt = new Date(Date.now() + 86400000).toISOString();
    expect(
      canJoinStudySession({
        session: {
          hostId: "host-1",
          status: "upcoming",
          startsAt: futureStartsAt,
          maxParticipants: 2,
          confirmedCount: 2,
        },
        userId: "u2",
        isBlockedWithHost: false,
        existingParticipantStatus: null,
      }).ok
    ).toBe(false);

    expect(
      canApproveSessionParticipant({
        session: {
          hostId: "host-1",
          maxParticipants: 3,
          confirmedCount: 3,
          status: "upcoming",
        },
        actorId: "host-1",
        participantStatus: "pending",
      }).ok
    ).toBe(false);
  });

  it("enforces sliding-window rate limits", () => {
    expect(checkRateLimit("msg:u1", 2, 60000, 1000).allowed).toBe(true);
    expect(checkRateLimit("msg:u1", 2, 60000, 2000).allowed).toBe(true);
    expect(checkRateLimit("msg:u1", 2, 60000, 3000).allowed).toBe(false);
    expect(checkRateLimit("msg:u1", 2, 60000, 65000).allowed).toBe(true);
  });
});
