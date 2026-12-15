import { cookies } from "next/headers";
import { getDataBackendMode } from "@/lib/supabase/config";
import {
  localClearSessionCookie,
  localGetSessionActor,
  localRepo,
} from "./local-store";
import { supabaseGetSessionActor, supabaseRepo } from "./supabase-repo";
import type { CampusMetadata, SessionActor } from "./repo-types";

export async function getSessionActor(): Promise<SessionActor | null> {
  // Ensure any page checking auth is dynamically rendered per request
  await cookies();
  const mode = getDataBackendMode();
  if (mode === "local") return localGetSessionActor();
  if (mode === "supabase") return supabaseGetSessionActor();
  return null;
}

export async function signOutCurrentActor(): Promise<void> {
  const mode = getDataBackendMode();
  if (mode === "local") {
    await localClearSessionCookie();
    return;
  }
  if (mode === "supabase") {
    await supabaseRepo.signOut();
  }
}

export function getRepository() {
  const mode = getDataBackendMode();
  if (mode === "local") return localRepo;
  if (mode === "supabase") return supabaseRepo;
  return null;
}

export async function getSafeCampusMetadata(): Promise<CampusMetadata> {
  const repo = getRepository();
  if (repo) {
    try {
      return await repo.getCampusMetadata();
    } catch {
      // Fallback to static NITJ metadata if DB is not yet migrated
    }
  }
  return localRepo.getCampusMetadata();
}
