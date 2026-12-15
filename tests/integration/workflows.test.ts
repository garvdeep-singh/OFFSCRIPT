import fs from "fs";
import os from "os";
import path from "path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Mock next/headers cookies for server-side localRepo session calls
vi.mock("next/headers", () => {
  const store = new Map<string, string>();
  return {
    cookies: async () => ({
      get: (name: string) =>
        store.has(name) ? { name, value: store.get(name)! } : undefined,
      set: (name: string, value: string) => {
        store.set(name, value);
      },
      delete: (name: string) => {
        store.delete(name);
      },
    }),
  };
});

import { localRepo } from "@/lib/data/local-store";

describe("OFFSCRIPT End-to-End Repository Integration", () => {
  let tmpDir: string;
  let studentAId: string;
  let studentBId: string;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "offscript-int-"));
    process.env.OFFSCRIPT_LOCAL_DATA_DIR = tmpDir;
  });

  afterAll(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    delete process.env.OFFSCRIPT_LOCAL_DATA_DIR;
  });

  it("handles signup, verification, onboarding, discovery, matching, messaging, sessions, blocking, and admin moderation", async () => {
    const meta = await localRepo.getCampusMetadata();
    expect(meta.college.emailDomain).toBe("nitj.ac.in");
    expect(meta.branches.length).toBeGreaterThanOrEqual(12);

    // 1. Reject non-NITJ domain
    const badSignup = await localRepo.signUp({
      fullName: "External User",
      email: "user@gmail.com",
      password: "Password123",
    });
    expect(badSignup.ok).toBe(false);

    // 2. Register Student A and verify email
    const signupA = await localRepo.signUp({
      fullName: "Riya Kapoor",
      email: "riya.cs@nitj.ac.in",
      password: "Password123",
    });
    expect(signupA.ok).toBe(true);
    studentAId = signupA.data!.userId;
    expect((await localRepo.verifyEmail(signupA.data!.verificationToken)).ok).toBe(true);

    // Prevent duplicate signup
    const dup = await localRepo.signUp({
      fullName: "Riya Duplicate",
      email: "riya.cs@nitj.ac.in",
      password: "Password123",
    });
    expect(dup.ok).toBe(false);

    // 3. Register Student B and verify email
    const signupB = await localRepo.signUp({
      fullName: "Devansh Malhotra",
      email: "devansh.ec@nitj.ac.in",
      password: "Password123",
    });
    expect(signupB.ok).toBe(true);
    studentBId = signupB.data!.userId;
    expect((await localRepo.verifyEmail(signupB.data!.verificationToken)).ok).toBe(true);

    // 4. Complete onboarding for both
    await localRepo.completeOnboarding(studentAId, {
      fullName: "Riya Kapoor",
      avatarUrl: "/avatars/demo-1.svg",
      branchId: meta.branches[0].id,
      academicYearId: meta.academicYears[1].id,
      bio: "Exploring systems, product design, and late afternoon reading sessions.",
      interestIds: [meta.interests[0].id, meta.interests[3].id],
      intentions: ["study_partner", "make_friends"],
      preferredStudyStyle: "silent_study",
      preferredStudyTimings: ["Evening (5 PM - 8 PM)"],
      instagramUsername: "riya_private",
    });

    await localRepo.completeOnboarding(studentBId, {
      fullName: "Devansh Malhotra",
      avatarUrl: "/avatars/demo-2.svg",
      branchId: meta.branches[1].id,
      academicYearId: meta.academicYears[1].id,
      bio: "ECE sophomore into design, coffee, and quiet library hours.",
      interestIds: [meta.interests[3].id, meta.interests[5].id],
      intentions: ["study_partner"],
      preferredStudyStyle: "silent_study",
      preferredStudyTimings: ["Evening (5 PM - 8 PM)"],
    });

    // 5. Privacy check: Instagram hidden by default, self excluded from discovery
    const feedA = await localRepo.getDiscoveryFeed(studentAId, {});
    expect(feedA.candidates.some((c) => c.profile.id === studentAId)).toBe(false);
    const peerBView = await localRepo.getPublicProfileById(studentBId, studentAId);
    expect(peerBView.data?.profile.instagramUsername).toBeNull();

    // 6. Send connection request, ensure unauthorized actor cannot accept, then accept properly
    const reqRes = await localRepo.sendConnectionRequest(
      studentAId,
      studentBId,
      "Want to do a quiet library sprint?"
    );
    expect(reqRes.ok).toBe(true);

    const selfAccept = await localRepo.respondToConnectionRequest(
      studentAId,
      reqRes.data!.id,
      "accepted"
    );
    expect(selfAccept.ok).toBe(false);

    const acceptRes = await localRepo.respondToConnectionRequest(
      studentBId,
      reqRes.data!.id,
      "accepted"
    );
    expect(acceptRes.ok).toBe(true);
    const convId = acceptRes.data!.conversationId!;

    // 7. Messaging: participants can message, unrelated demo user cannot
    const unauthMsg = await localRepo.sendMessage(
      "demo-user-kabir",
      convId,
      "Intruder message"
    );
    expect(unauthMsg.ok).toBe(false);

    const msgRes = await localRepo.sendMessage(
      studentAId,
      convId,
      "Meet at Central Library at 5:30 PM?"
    );
    expect(msgRes.ok).toBe(true);

    const thread = await localRepo.getConversationWithMessages(studentBId, convId);
    expect(thread.ok).toBe(true);
    expect(thread.data!.messages.length).toBe(1);

    // 8. Study sessions: create with max 2 seats, B joins, 3rd user overbooking prevented
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const sessionRes = await localRepo.createStudySession(studentAId, {
      title: "Evening Algorithms Sprint",
      description: "Focused 90-minute problem solving session.",
      sessionDate: tomorrow,
      startTime: "18:00",
      durationMinutes: 90,
      locationId: meta.locations[0].id,
      sessionType: "silent_study",
      maxParticipants: 2,
      subjectTag: "Algorithms",
      approvalRequired: false,
    });
    expect(sessionRes.ok).toBe(true);
    const sessionId = sessionRes.data!.id;

    const joinB = await localRepo.joinStudySession(studentBId, sessionId);
    expect(joinB.ok).toBe(true);

    const overbook = await localRepo.joinStudySession("demo-user-kabir", sessionId);
    expect(overbook.ok).toBe(false);
    expect(overbook.error).toContain("full capacity");

    // 9. Blocking hides users and prevents messaging
    await localRepo.blockUser(studentAId, studentBId, "Testing block");
    const blockedMsg = await localRepo.sendMessage(studentBId, convId, "Hello?");
    expect(blockedMsg.ok).toBe(false);

    // 10. Reporting & Admin authorization
    const reportRes = await localRepo.submitReport(studentAId, {
      reportedUserId: studentBId,
      category: "spam",
      description: "Repeated unwanted spam messages in test.",
    });
    expect(reportRes.ok).toBe(true);

    const nonAdminAttempt = await localRepo.getAdminDashboardStats(studentAId);
    expect(nonAdminAttempt.ok).toBe(false);

    const adminStats = await localRepo.getAdminDashboardStats("demo-user-admin");
    expect(adminStats.ok).toBe(true);
    expect(adminStats.data!.pendingReports).toBeGreaterThanOrEqual(1);
  });
});
