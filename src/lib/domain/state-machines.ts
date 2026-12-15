import type { ConnectionRequest, ConnectionRequestStatus, StudySession } from "./types";

export interface TransitionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

export function canCreateConnectionRequest(params: {
  senderId: string;
  receiverId: string;
  isBlocked: boolean;
  alreadyConnected: boolean;
  existingRequests: Pick<ConnectionRequest, "senderId" | "receiverId" | "status">[];
}): TransitionResult {
  const { senderId, receiverId, isBlocked, alreadyConnected, existingRequests } = params;

  if (senderId === receiverId) {
    return { ok: false, error: "You cannot send a connection request to yourself." };
  }
  if (isBlocked) {
    return { ok: false, error: "Connection requests are unavailable for this account." };
  }
  if (alreadyConnected) {
    return { ok: false, error: "You are already connected with this student." };
  }

  const hasActivePending = existingRequests.some(
    (req) =>
      req.status === "pending" &&
      ((req.senderId === senderId && req.receiverId === receiverId) ||
        (req.senderId === receiverId && req.receiverId === senderId))
  );

  if (hasActivePending) {
    return {
      ok: false,
      error: "A pending connection request already exists between you two.",
    };
  }

  return { ok: true };
}

export function validateConnectionRequestTransition(params: {
  request: Pick<ConnectionRequest, "senderId" | "receiverId" | "status">;
  actorId: string;
  nextStatus: Exclude<ConnectionRequestStatus, "pending">;
  isBlocked: boolean;
}): TransitionResult {
  const { request, actorId, nextStatus, isBlocked } = params;

  if (request.status !== "pending") {
    return { ok: false, error: "This connection request has already been resolved." };
  }

  if (nextStatus === "cancelled") {
    if (request.senderId !== actorId) {
      return { ok: false, error: "Only the sender can cancel a pending request." };
    }
    return { ok: true };
  }

  // accepted or declined
  if (request.senderId === actorId) {
    return { ok: false, error: "You cannot accept or decline your own request." };
  }
  if (request.receiverId !== actorId) {
    return { ok: false, error: "You are not authorized to respond to this request." };
  }
  if (nextStatus === "accepted" && isBlocked) {
    return { ok: false, error: "Cannot accept a request from a blocked account." };
  }

  return { ok: true };
}

export function validateStudySessionTime(
  sessionDate: string,
  startTime: string,
  now: Date = new Date()
): TransitionResult<{ startsAtIso: string }> {
  const parsed = new Date(`${sessionDate}T${startTime}:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { ok: false, error: "Invalid session date or starting time." };
  }
  if (parsed.getTime() <= now.getTime()) {
    return {
      ok: false,
      error: "Study sessions must be scheduled for a future date and time.",
    };
  }
  return { ok: true, data: { startsAtIso: parsed.toISOString() } };
}

export function canJoinStudySession(params: {
  session: Pick<StudySession, "hostId" | "status" | "startsAt" | "maxParticipants" | "confirmedCount">;
  userId: string;
  isBlockedWithHost: boolean;
  existingParticipantStatus: string | null;
  now?: Date;
}): TransitionResult {
  const {
    session,
    userId,
    isBlockedWithHost,
    existingParticipantStatus,
    now = new Date(),
  } = params;

  if (isBlockedWithHost) {
    return { ok: false, error: "You cannot join this session." };
  }
  if (session.status !== "upcoming") {
    return { ok: false, error: "This study session is no longer open." };
  }
  if (new Date(session.startsAt).getTime() <= now.getTime()) {
    return { ok: false, error: "This study session has already started or ended." };
  }
  if (session.hostId === userId) {
    return { ok: false, error: "You are already hosting this session." };
  }
  if (
    existingParticipantStatus === "confirmed" ||
    existingParticipantStatus === "pending"
  ) {
    return {
      ok: false,
      error: "You have already joined or requested to join this session.",
    };
  }
  if (session.confirmedCount >= session.maxParticipants) {
    return { ok: false, error: "This study session is already at full capacity." };
  }

  return { ok: true };
}

export function canApproveSessionParticipant(params: {
  session: Pick<StudySession, "hostId" | "maxParticipants" | "confirmedCount" | "status">;
  actorId: string;
  participantStatus: string;
}): TransitionResult {
  const { session, actorId, participantStatus } = params;
  if (session.hostId !== actorId) {
    return { ok: false, error: "Only the session host can approve requests." };
  }
  if (session.status !== "upcoming") {
    return { ok: false, error: "Cannot approve participants for a closed session." };
  }
  if (participantStatus !== "pending") {
    return { ok: false, error: "This join request is not pending." };
  }
  if (session.confirmedCount >= session.maxParticipants) {
    return {
      ok: false,
      error: "Session is at capacity. Increase max participants or remove a seat first.",
    };
  }
  return { ok: true };
}

// Simple sliding-window rate limiter for API routes / server actions
const rateLimitBuckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs: number = Date.now()
): { allowed: boolean; retryAfterSeconds: number } {
  const timestamps = rateLimitBuckets.get(key) ?? [];
  const cutoff = nowMs - windowMs;
  const recent = timestamps.filter((t) => t > cutoff);

  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000)
    );
    rateLimitBuckets.set(key, recent);
    return { allowed: false, retryAfterSeconds };
  }

  recent.push(nowMs);
  rateLimitBuckets.set(key, recent);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimitsForTests(): void {
  rateLimitBuckets.clear();
}
