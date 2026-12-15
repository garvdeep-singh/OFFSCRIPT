import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getInitials(name: string): string {
  const clean = name.replace(/\[Demo\]\s*/i, "").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "OS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function formatStudyStyleLabel(style: string | null | undefined): string {
  switch (style) {
    case "silent_study":
      return "Silent study";
    case "collaborative_study":
      return "Collaborative study";
    case "casual_study_and_conversation":
      return "Casual study & conversation";
    case "group_study":
      return "Group study";
    case "coffee_and_study":
      return "Coffee & study";
    default:
      return "Flexible";
  }
}

export function formatIntentionLabel(intention: string): string {
  switch (intention) {
    case "study_partner":
      return "Study partner";
    case "make_friends":
      return "Make friends";
    case "social_connections":
      return "Social connections";
    case "open_to_anything":
      return "Open to anything";
    default:
      return intention;
  }
}

export function getTomorrowDateString(): string {
  return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
