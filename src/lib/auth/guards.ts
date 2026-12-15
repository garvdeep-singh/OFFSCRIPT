import { redirect } from "next/navigation";
import { getRepository, getSessionActor } from "@/lib/data";
import type { SessionActor } from "@/lib/data/repo-types";

export async function requireVerifiedUser(options?: {
  allowIncompleteOnboarding?: boolean;
}): Promise<SessionActor> {
  const actor = await getSessionActor();
  if (!actor) {
    redirect("/login");
  }
  if (!actor.emailVerified) {
    redirect("/verify-email");
  }
  if (
    actor.profile?.accountStatus === "banned" ||
    actor.profile?.accountStatus === "suspended"
  ) {
    redirect("/login?error=restricted");
  }
  if (
    !options?.allowIncompleteOnboarding &&
    !actor.profile?.onboardingCompleted
  ) {
    redirect("/onboarding");
  }
  return actor;
}

export async function requireAdminActor(): Promise<SessionActor> {
  const actor = await requireVerifiedUser({ allowIncompleteOnboarding: true });
  if (!actor.isAdmin) {
    redirect("/discover");
  }
  return actor;
}

export async function requireApiActor(options?: {
  requireVerified?: boolean;
  requireOnboarded?: boolean;
  requireAdmin?: boolean;
}) {
  const actor = await getSessionActor();
  const repo = getRepository();
  if (!actor || !repo) {
    return { error: "Unauthorized. Please sign in.", status: 401 as const };
  }
  if (options?.requireVerified !== false && !actor.emailVerified) {
    return {
      error: "Please verify your @nitj.ac.in email address first.",
      status: 403 as const,
    };
  }
  if (
    actor.profile?.accountStatus === "banned" ||
    actor.profile?.accountStatus === "suspended"
  ) {
    return { error: "Your account is currently restricted.", status: 403 as const };
  }
  if (options?.requireOnboarded && !actor.profile?.onboardingCompleted) {
    return { error: "Please complete onboarding first.", status: 403 as const };
  }
  if (options?.requireAdmin && !actor.isAdmin) {
    return { error: "Administrator privileges required.", status: 403 as const };
  }
  return { actor, repo };
}

export async function getShellCounts(userId: string) {
  const repo = getRepository();
  if (!repo) return { unreadNotifications: 0, unreadMessages: 0 };
  const [notifications, conversations] = await Promise.all([
    repo.listNotifications(userId),
    repo.listConversations(userId),
  ]);
  return {
    unreadNotifications: notifications.filter((n) => !n.isRead).length,
    unreadMessages: conversations.reduce((sum, c) => sum + c.unreadCount, 0),
  };
}
