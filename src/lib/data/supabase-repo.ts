import type {
  AcademicBranch,
  AcademicYear,
  AdminRoleType,
  AppNotification,
  CampusLocation,
  ChatMessage,
  College,
  Connection,
  ConnectionRequest,
  ConversationSummary,
  DiscoveryCandidate,
  Interest,
  ModerationAction,
  PlatformAnnouncement,
  PublicProfile,
  ReportCategory,
  ReportStatus,
  SessionParticipantStatus,
  SessionTypeConfig,
  StudySession,
  UserBlock,
  UserPreferences,
  UserReport,
} from "@/lib/domain/types";
import {
  calculateCompatibility,
  scoreRouletteSession,
  scoreRouletteStudent,
  type RouletteCriteria,
} from "@/lib/domain/matching";
import {
  checkRateLimit,
  validateStudySessionTime,
} from "@/lib/domain/state-machines";
import {
  isAllowedInstitutionalEmail,
  normalizeInstitutionalEmail,
  validateAvatarFile,
} from "@/lib/domain/validation";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import { getAllowedEmailDomains } from "@/lib/supabase/config";
import type {
  ActionResult,
  AdminDashboardStats,
  AdminUserSummary,
  CampusMetadata,
  DiscoveryFilters,
  SessionActor,
  SessionFilters,
} from "./repo-types";

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapProfileRow(row: any, includePrivate = false): PublicProfile {
  const prefs = Array.isArray(row.user_preferences)
    ? row.user_preferences[0]
    : row.user_preferences;

  const allowAvail = includePrivate || prefs?.show_availability !== false;
  const allowIg = includePrivate || prefs?.show_instagram === true;
  const allowMedia = includePrivate || prefs?.show_music_movies !== false;

  const interests: Interest[] = Array.isArray(row.profile_interests)
    ? row.profile_interests
        .map((pi: any) => pi.interests)
        .filter(Boolean)
        .map((i: any) => ({
          id: i.id,
          name: i.name,
          category: i.category,
          isActive: i.is_active ?? true,
        }))
    : [];

  return {
    id: row.id,
    collegeId: row.college_id,
    fullName: row.full_name,
    avatarUrl: row.avatar_url ?? null,
    branchId: row.branch_id ?? null,
    branchCode: row.academic_branches?.code ?? null,
    branchName: row.academic_branches?.name ?? null,
    academicYearId: row.academic_year_id ?? null,
    academicYearLabel: row.academic_years?.label ?? null,
    bio: row.bio ?? "",
    intentions: row.intentions ?? [],
    interests,
    hobbies: row.hobbies ?? [],
    favouriteMusic: allowMedia ? row.favourite_music ?? null : null,
    favouriteMovies: allowMedia ? row.favourite_movies ?? null : null,
    instagramUsername: allowIg ? row.instagram_username ?? null : null,
    preferredStudyTimings: row.preferred_study_timings ?? [],
    preferredStudyLocationId: row.preferred_study_location_id ?? null,
    preferredStudyLocationName: row.campus_locations?.name ?? null,
    preferredStudyStyle: row.preferred_study_style ?? null,
    availabilityNote: allowAvail ? row.availability_note ?? null : null,
    availabilitySlots: allowAvail ? row.availability_slots ?? [] : [],
    onboardingCompleted: Boolean(row.onboarding_completed),
    emailVerified: Boolean(row.email_verified),
    accountStatus: row.account_status,
    lastActiveAt: row.last_active_at,
    createdAt: row.created_at,
    preferences: prefs
      ? {
          userId: prefs.user_id,
          discoverable: prefs.discoverable,
          showAvailability: prefs.show_availability,
          showInstagram: prefs.show_instagram,
          showStudySessions: prefs.show_study_sessions,
          showMusicMovies: prefs.show_music_movies,
          studyRouletteOptIn: prefs.study_roulette_opt_in,
          rouletteWindow: prefs.roulette_window,
          rouletteSessionType: prefs.roulette_session_type,
          rouletteDurationMinutes: prefs.roulette_duration_minutes,
          rouletteGroupPreference: prefs.roulette_group_preference,
          rouletteSubject: prefs.roulette_subject ?? null,
          preferredBranchIds: prefs.preferred_branch_ids ?? [],
          preferredYearIds: prefs.preferred_year_ids ?? [],
          preferredIntentions: prefs.preferred_intentions ?? [],
        }
      : undefined,
  };
}

const PROFILE_SELECT = `
  *,
  academic_branches ( id, code, name ),
  academic_years ( id, label, year_number ),
  campus_locations ( id, name ),
  user_preferences (*),
  profile_interests ( interests ( id, name, category, is_active ) )
`;

export async function supabaseGetSessionActor(): Promise<SessionActor | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profileRow }, { data: adminRow }] = await Promise.all([
    supabase.from("profiles").select(PROFILE_SELECT).eq("id", user.id).maybeSingle(),
    supabase.from("admin_roles").select("role").eq("user_id", user.id).maybeSingle(),
  ]);

  return {
    userId: user.id,
    email: user.email ?? "",
    emailVerified: Boolean(user.email_confirmed_at),
    isAdmin: Boolean(adminRow),
    adminRole: (adminRow?.role as AdminRoleType) ?? null,
    profile: profileRow ? mapProfileRow(profileRow, true) : null,
  };
}

export const supabaseRepo = {
  async getCampusMetadata(): Promise<CampusMetadata> {
    const supabase = await createSupabaseServerClient();
    const [
      { data: collegeRows },
      { data: branchRows },
      { data: yearRows },
      { data: locationRows },
      { data: sessionTypeRows },
      { data: interestRows },
      { data: announcementRows },
    ] = await Promise.all([
      supabase.from("colleges").select("*").eq("is_active", true).limit(1),
      supabase.from("academic_branches").select("*").eq("is_active", true).order("sort_order"),
      supabase.from("academic_years").select("*").eq("is_active", true).order("sort_order"),
      supabase.from("campus_locations").select("*").eq("is_active", true).order("name"),
      supabase.from("session_types").select("*").eq("is_active", true).order("sort_order"),
      supabase.from("interests").select("*").eq("is_active", true).order("name"),
      supabase.from("platform_announcements").select("*").eq("is_active", true).order("created_at", { ascending: false }),
    ]);

    const c = collegeRows?.[0];
    const college: College = c
      ? {
          id: c.id,
          name: c.name,
          shortName: c.short_name,
          emailDomain: c.email_domain,
          city: c.city,
          isActive: c.is_active,
        }
      : {
          id: "11111111-1111-4111-8111-111111111111",
          name: "Dr B R Ambedkar National Institute of Technology Jalandhar",
          shortName: "NIT Jalandhar",
          emailDomain: "nitj.ac.in",
          city: "Jalandhar",
          isActive: true,
        };

    return {
      college,
      branches: (branchRows ?? []).map((b: any): AcademicBranch => ({
        id: b.id,
        collegeId: b.college_id,
        code: b.code,
        name: b.name,
        degreeType: b.degree_type,
        isActive: b.is_active,
        sortOrder: b.sort_order,
      })),
      academicYears: (yearRows ?? []).map((y: any): AcademicYear => ({
        id: y.id,
        collegeId: y.college_id,
        label: y.label,
        yearNumber: y.year_number,
        isActive: y.is_active,
        sortOrder: y.sort_order,
      })),
      locations: (locationRows ?? []).map((l: any): CampusLocation => ({
        id: l.id,
        collegeId: l.college_id,
        name: l.name,
        building: l.building,
        description: l.description,
        isActive: l.is_active,
      })),
      sessionTypes: (sessionTypeRows ?? []).map((s: any): SessionTypeConfig => ({
        id: s.id,
        slug: s.slug,
        label: s.label,
        description: s.description,
        isActive: s.is_active,
        sortOrder: s.sort_order,
      })),
      interests: (interestRows ?? []).map((i: any): Interest => ({
        id: i.id,
        name: i.name,
        category: i.category,
        isActive: i.is_active,
      })),
      announcements: (announcementRows ?? []).map((a: any): PlatformAnnouncement => ({
        id: a.id,
        collegeId: a.college_id,
        title: a.title,
        body: a.body,
        isActive: a.is_active,
        createdAt: a.created_at,
      })),
    };
  },

  async signUp(input: {
    fullName: string;
    email: string;
    password: string;
    origin?: string;
  }): Promise<ActionResult<{ userId: string }>> {
    const normalized = normalizeInstitutionalEmail(input.email);
    if (!isAllowedInstitutionalEmail(normalized, getAllowedEmailDomains())) {
      return {
        ok: false,
        error: "Only NIT Jalandhar institutional emails (@nitj.ac.in) are eligible.",
      };
    }

    const supabase = await createSupabaseServerClient();
    const siteUrl = input.origin || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const { data, error } = await supabase.auth.signUp({
      email: normalized,
      password: input.password,
      options: {
        emailRedirectTo: `${siteUrl}/auth/callback?next=/onboarding`,
        data: {
          full_name: input.fullName.trim(),
        },
      },
    });

    if (error) {
      return { ok: false, error: error.message };
    }
    if (!data.user) {
      return { ok: false, error: "Could not create account. Please try again." };
    }
    if (data.user.identities && data.user.identities.length === 0) {
      return { ok: false, error: "An account with this institutional email already exists." };
    }

    return { ok: true, data: { userId: data.user.id } };
  },

  async resendVerification(email: string, origin?: string): Promise<ActionResult> {
    const supabase = await createSupabaseServerClient();
    const siteUrl = origin || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: normalizeInstitutionalEmail(email),
      options: {
        emailRedirectTo: `${siteUrl}/auth/callback?next=/onboarding`,
      },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  async signIn(input: { email: string; password: string }): Promise<ActionResult<SessionActor>> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: normalizeInstitutionalEmail(input.email),
      password: input.password,
    });
    if (error) return { ok: false, error: error.message };
    const actor = await supabaseGetSessionActor();
    if (!actor) return { ok: false, error: "Unable to establish session." };
    if (actor.profile?.accountStatus === "banned") {
      await supabase.auth.signOut();
      return { ok: false, error: "This account is permanently banned." };
    }
    return { ok: true, data: actor };
  },

  async signOut(): Promise<void> {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  },

  async requestPasswordReset(email: string, origin?: string): Promise<ActionResult> {
    const supabase = await createSupabaseServerClient();
    const siteUrl = origin || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const { error } = await supabase.auth.resetPasswordForEmail(
      normalizeInstitutionalEmail(email),
      { redirectTo: `${siteUrl}/auth/callback?next=/reset-password` }
    );
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  async resetPassword(newPassword: string): Promise<ActionResult> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  async uploadAvatar(
    userId: string,
    fileBuffer: Buffer,
    mimeType: string
  ): Promise<ActionResult<{ avatarUrl: string }>> {
    const check = validateAvatarFile(mimeType, fileBuffer.byteLength);
    if (!check.valid) return { ok: false, error: check.error };
    const supabase = await createSupabaseServerClient();
    const ext = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
    const objectPath = `${userId}/avatar-${Date.now()}.${ext}`;
    const { error } = await supabase.storage
      .from("avatars")
      .upload(objectPath, fileBuffer, { contentType: mimeType, upsert: true });
    if (error) return { ok: false, error: error.message };
    const { data } = supabase.storage.from("avatars").getPublicUrl(objectPath);
    return { ok: true, data: { avatarUrl: data.publicUrl } };
  },

  async completeOnboarding(userId: string, payload: any): Promise<ActionResult<PublicProfile>> {
    const supabase = await createSupabaseServerClient();
    const { error: profErr } = await supabase
      .from("profiles")
      .update({
        full_name: payload.fullName.trim(),
        avatar_url: payload.avatarUrl,
        branch_id: payload.branchId,
        academic_year_id: payload.academicYearId,
        bio: payload.bio.trim(),
        intentions: payload.intentions,
        instagram_username: payload.instagramUsername?.trim() || null,
        hobbies: payload.hobbies ?? [],
        favourite_music: payload.favouriteMusic?.trim() || null,
        favourite_movies: payload.favouriteMovies?.trim() || null,
        preferred_study_timings: payload.preferredStudyTimings ?? [],
        preferred_study_location_id: payload.preferredStudyLocationId || null,
        preferred_study_style: payload.preferredStudyStyle ?? null,
        availability_note: payload.availabilityNote?.trim() || null,
        availability_slots: payload.availabilitySlots ?? [],
        onboarding_completed: true,
        last_active_at: new Date().toISOString(),
      })
      .eq("id", userId);

    if (profErr) return { ok: false, error: profErr.message };

    await supabase.from("profile_interests").delete().eq("profile_id", userId);
    if (Array.isArray(payload.interestIds) && payload.interestIds.length > 0) {
      await supabase.from("profile_interests").insert(
        payload.interestIds.map((interestId: string) => ({
          profile_id: userId,
          interest_id: interestId,
        }))
      );
    }

    const { data: updated } = await supabase
      .from("profiles")
      .select(PROFILE_SELECT)
      .eq("id", userId)
      .single();
    return { ok: true, data: mapProfileRow(updated, true) };
  },

  async updateProfile(userId: string, payload: any): Promise<ActionResult<PublicProfile>> {
    const supabase = await createSupabaseServerClient();
    const updateData: Record<string, any> = { last_active_at: new Date().toISOString() };
    if (payload.fullName !== undefined) updateData.full_name = payload.fullName.trim();
    if (payload.avatarUrl !== undefined) updateData.avatar_url = payload.avatarUrl;
    if (payload.branchId !== undefined) updateData.branch_id = payload.branchId;
    if (payload.academicYearId !== undefined) updateData.academic_year_id = payload.academicYearId;
    if (payload.bio !== undefined) updateData.bio = payload.bio.trim();
    if (payload.intentions !== undefined) updateData.intentions = payload.intentions;
    if (payload.hobbies !== undefined) updateData.hobbies = payload.hobbies;
    if (payload.favouriteMusic !== undefined) updateData.favourite_music = payload.favouriteMusic || null;
    if (payload.favouriteMovies !== undefined) updateData.favourite_movies = payload.favouriteMovies || null;
    if (payload.instagramUsername !== undefined) updateData.instagram_username = payload.instagramUsername || null;
    if (payload.preferredStudyTimings !== undefined) updateData.preferred_study_timings = payload.preferredStudyTimings;
    if (payload.preferredStudyLocationId !== undefined) updateData.preferred_study_location_id = payload.preferredStudyLocationId || null;
    if (payload.preferredStudyStyle !== undefined) updateData.preferred_study_style = payload.preferredStudyStyle ?? null;
    if (payload.availabilityNote !== undefined) updateData.availability_note = payload.availabilityNote || null;
    if (payload.availabilitySlots !== undefined) updateData.availability_slots = payload.availabilitySlots;

    const { error } = await supabase.from("profiles").update(updateData).eq("id", userId);
    if (error) return { ok: false, error: error.message };

    if (Array.isArray(payload.interestIds)) {
      await supabase.from("profile_interests").delete().eq("profile_id", userId);
      if (payload.interestIds.length > 0) {
        await supabase.from("profile_interests").insert(
          payload.interestIds.map((interestId: string) => ({
            profile_id: userId,
            interest_id: interestId,
          }))
        );
      }
    }

    const { data: updated } = await supabase
      .from("profiles")
      .select(PROFILE_SELECT)
      .eq("id", userId)
      .single();
    return { ok: true, data: mapProfileRow(updated, true) };
  },

  async updatePreferences(
    userId: string,
    updates: Partial<UserPreferences>
  ): Promise<ActionResult<UserPreferences>> {
    const supabase = await createSupabaseServerClient();
    const dbPatch: Record<string, any> = {};
    if (updates.discoverable !== undefined) dbPatch.discoverable = updates.discoverable;
    if (updates.showAvailability !== undefined) dbPatch.show_availability = updates.showAvailability;
    if (updates.showInstagram !== undefined) dbPatch.show_instagram = updates.showInstagram;
    if (updates.showStudySessions !== undefined) dbPatch.show_study_sessions = updates.showStudySessions;
    if (updates.showMusicMovies !== undefined) dbPatch.show_music_movies = updates.showMusicMovies;
    if (updates.studyRouletteOptIn !== undefined) dbPatch.study_roulette_opt_in = updates.studyRouletteOptIn;
    if (updates.rouletteWindow !== undefined) dbPatch.roulette_window = updates.rouletteWindow;
    if (updates.rouletteSessionType !== undefined) dbPatch.roulette_session_type = updates.rouletteSessionType;
    if (updates.rouletteDurationMinutes !== undefined) dbPatch.roulette_duration_minutes = updates.rouletteDurationMinutes;
    if (updates.rouletteGroupPreference !== undefined) dbPatch.roulette_group_preference = updates.rouletteGroupPreference;
    if (updates.rouletteSubject !== undefined) dbPatch.roulette_subject = updates.rouletteSubject;

    const { data, error } = await supabase
      .from("user_preferences")
      .update(dbPatch)
      .eq("user_id", userId)
      .select("*")
      .single();
    if (error) return { ok: false, error: error.message };

    return {
      ok: true,
      data: {
        userId: data.user_id,
        discoverable: data.discoverable,
        showAvailability: data.show_availability,
        showInstagram: data.show_instagram,
        showStudySessions: data.show_study_sessions,
        showMusicMovies: data.show_music_movies,
        studyRouletteOptIn: data.study_roulette_opt_in,
        rouletteWindow: data.roulette_window,
        rouletteSessionType: data.roulette_session_type,
        rouletteDurationMinutes: data.roulette_duration_minutes,
        rouletteGroupPreference: data.roulette_group_preference,
        rouletteSubject: data.roulette_subject,
        preferredBranchIds: data.preferred_branch_ids ?? [],
        preferredYearIds: data.preferred_year_ids ?? [],
        preferredIntentions: data.preferred_intentions ?? [],
      },
    };
  },

  async getPublicProfileById(viewerId: string, targetUserId: string) {
    const supabase = await createSupabaseServerClient();
    const { data: targetRow } = await supabase
      .from("profiles")
      .select(PROFILE_SELECT)
      .eq("id", targetUserId)
      .maybeSingle();

    if (!targetRow) return { ok: false, error: "Profile not found." } as const;

    const profile = mapProfileRow(targetRow, viewerId === targetUserId);
    const { data: viewerRow } = await supabase
      .from("profiles")
      .select(PROFILE_SELECT)
      .eq("id", viewerId)
      .maybeSingle();
    const viewer = viewerRow ? mapProfileRow(viewerRow, true) : null;

    const [uA, uB] = viewerId < targetUserId ? [viewerId, targetUserId] : [targetUserId, viewerId];
    const [{ data: conn }, { data: reqs }] = await Promise.all([
      supabase.from("connections").select("id").eq("user_a_id", uA).eq("user_b_id", uB).maybeSingle(),
      supabase
        .from("connection_requests")
        .select("*")
        .eq("status", "pending")
        .or(`and(sender_id.eq.${viewerId},receiver_id.eq.${targetUserId}),and(sender_id.eq.${targetUserId},receiver_id.eq.${viewerId})`),
    ]);

    let connectionStatus: DiscoveryCandidate["connectionStatus"] = "none";
    let pendingRequestId: string | undefined;
    let conversationId: string | undefined;

    if (conn) {
      connectionStatus = "connected";
      const { data: conv } = await supabase
        .from("conversations")
        .select("id")
        .eq("connection_id", conn.id)
        .maybeSingle();
      conversationId = conv?.id;
    } else if (reqs && reqs[0]) {
      pendingRequestId = reqs[0].id;
      connectionStatus = reqs[0].sender_id === viewerId ? "outgoing_pending" : "incoming_pending";
    }

    return {
      ok: true as const,
      data: {
        profile,
        connectionStatus,
        pendingRequestId,
        conversationId,
        compatibility: viewer && viewerId !== targetUserId ? calculateCompatibility(viewer, profile) : undefined,
      },
    };
  },

  async getDiscoveryFeed(viewerId: string, filters: DiscoveryFilters) {
    const supabase = await createSupabaseServerClient();
    const [{ data: viewerRow }, { data: skipRows }, { data: connRows }, { data: reqRows }] =
      await Promise.all([
        supabase.from("profiles").select(PROFILE_SELECT).eq("id", viewerId).single(),
        supabase.from("profile_skips").select("skipped_user_id").eq("user_id", viewerId),
        supabase.from("connections").select("user_a_id,user_b_id").or(`user_a_id.eq.${viewerId},user_b_id.eq.${viewerId}`),
        supabase.from("connection_requests").select("sender_id,receiver_id,status").or(`sender_id.eq.${viewerId},receiver_id.eq.${viewerId}`).in("status", ["pending", "declined"]),
      ]);

    if (!viewerRow) return { candidates: [], total: 0, page: 1, pageSize: 12 };
    const viewer = mapProfileRow(viewerRow, true);

    const excluded = new Set<string>([viewerId]);
    for (const s of skipRows ?? []) excluded.add(s.skipped_user_id);
    for (const c of connRows ?? []) {
      excluded.add(c.user_a_id === viewerId ? c.user_b_id : c.user_a_id);
    }
    for (const r of reqRows ?? []) {
      excluded.add(r.sender_id === viewerId ? r.receiver_id : r.sender_id);
    }

    let query = supabase
      .from("profiles")
      .select(PROFILE_SELECT)
      .eq("account_status", "active")
      .eq("onboarding_completed", true)
      .eq("email_verified", true)
      .neq("id", viewerId)
      .limit(120);

    if (filters.branchId) query = query.eq("branch_id", filters.branchId);
    if (filters.academicYearId) query = query.eq("academic_year_id", filters.academicYearId);
    if (filters.studyStyle) query = query.eq("preferred_study_style", filters.studyStyle);

    const { data: rows } = await query;
    const candidates: DiscoveryCandidate[] = [];

    for (const row of rows ?? []) {
      if (excluded.has(row.id)) continue;
      const candidate = mapProfileRow(row, false);
      if (candidate.preferences && !candidate.preferences.discoverable) continue;
      if (filters.intention && !candidate.intentions.includes(filters.intention)) continue;
      if (filters.interestId && !candidate.interests.some((i) => i.id === filters.interestId)) continue;
      if (filters.availabilityOnly && !candidate.availabilityNote && candidate.preferredStudyTimings.length === 0) continue;
      if (filters.search) {
        const q = filters.search.toLowerCase();
        const hay = `${candidate.fullName} ${candidate.branchName ?? ""} ${candidate.bio} ${candidate.interests.map((i) => i.name).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }

      candidates.push({
        profile: candidate,
        compatibility: calculateCompatibility(viewer, candidate),
        connectionStatus: "none",
      });
    }

    candidates.sort((a, b) => b.compatibility.score - a.compatibility.score);
    const page = Math.max(1, filters.page ?? 1);
    const pageSize = Math.min(24, Math.max(1, filters.pageSize ?? 12));
    const start = (page - 1) * pageSize;
    return {
      candidates: candidates.slice(start, start + pageSize),
      total: candidates.length,
      page,
      pageSize,
    };
  },

  async skipProfile(viewerId: string, targetUserId: string): Promise<ActionResult> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("profile_skips")
      .upsert({ user_id: viewerId, skipped_user_id: targetUserId });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  async sendConnectionRequest(senderId: string, receiverId: string, introNote?: string): Promise<ActionResult<ConnectionRequest>> {
    const rl = checkRateLimit(`conn_req:${senderId}`, 25, 60 * 60 * 1000);
    if (!rl.allowed) return { ok: false, error: `Rate limit exceeded. Try again in ${rl.retryAfterSeconds}s.` };
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("connection_requests")
      .insert({
        sender_id: senderId,
        receiver_id: receiverId,
        status: "pending",
        intro_note: introNote?.trim() || null,
      })
      .select("*")
      .single();
    if (error) return { ok: false, error: error.message };

    const admin = createSupabaseAdminClient();
    await admin.from("notifications").insert({
      user_id: receiverId,
      type: "connection_request",
      title: "New connection request",
      body: "A student wants to connect with you on OFFSCRIPT.",
      link_url: "/matches",
      actor_id: senderId,
      entity_type: "connection_request",
      entity_id: data.id,
    });

    return {
      ok: true,
      data: {
        id: data.id,
        senderId: data.sender_id,
        receiverId: data.receiver_id,
        status: data.status,
        introNote: data.intro_note,
        respondedAt: data.responded_at,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      },
    };
  },

  async respondToConnectionRequest(
    actorId: string,
    requestId: string,
    nextStatus: "accepted" | "declined" | "cancelled"
  ): Promise<ActionResult<{ conversationId?: string }>> {
    const supabase = await createSupabaseServerClient();
    if (nextStatus === "accepted") {
      const { data: conversationId, error } = await supabase.rpc(
        "accept_connection_request",
        { p_request_id: requestId }
      );
      if (error) return { ok: false, error: error.message };
      return { ok: true, data: { conversationId } };
    }

    const { error } = await supabase
      .from("connection_requests")
      .update({ status: nextStatus, responded_at: new Date().toISOString() })
      .eq("id", requestId)
      .eq(nextStatus === "cancelled" ? "sender_id" : "receiver_id", actorId);
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: {} };
  },

  async getMatchesOverview(userId: string) {
    const supabase = await createSupabaseServerClient();
    const [{ data: reqRows }, { data: connRows }] = await Promise.all([
      supabase
        .from("connection_requests")
        .select("*")
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
        .order("created_at", { ascending: false }),
      supabase
        .from("connections")
        .select("*, conversations(id)")
        .or(`user_a_id.eq.${userId},user_b_id.eq.${userId}`),
    ]);

    const peerIds = new Set<string>();
    for (const r of reqRows ?? []) {
      peerIds.add(r.sender_id);
      peerIds.add(r.receiver_id);
    }
    for (const c of connRows ?? []) {
      peerIds.add(c.user_a_id === userId ? c.user_b_id : c.user_a_id);
    }

    const profileMap = new Map<string, PublicProfile>();
    if (peerIds.size > 0) {
      const { data: profs } = await supabase
        .from("profiles")
        .select(PROFILE_SELECT)
        .in("id", Array.from(peerIds));
      for (const p of profs ?? []) profileMap.set(p.id, mapProfileRow(p, false));
    }

    const mapReq = (r: any): ConnectionRequest => ({
      id: r.id,
      senderId: r.sender_id,
      receiverId: r.receiver_id,
      status: r.status,
      introNote: r.intro_note,
      respondedAt: r.responded_at,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      sender: profileMap.get(r.sender_id),
      receiver: profileMap.get(r.receiver_id),
    });

    const incoming = (reqRows ?? []).filter((r: any) => r.receiver_id === userId && r.status === "pending").map(mapReq);
    const outgoing = (reqRows ?? []).filter((r: any) => r.sender_id === userId && r.status === "pending").map(mapReq);
    const history = (reqRows ?? []).filter((r: any) => r.status === "declined" || r.status === "cancelled").map(mapReq);
    const accepted: Connection[] = (connRows ?? []).map((c: any) => {
      const peerId = c.user_a_id === userId ? c.user_b_id : c.user_a_id;
      const convId = Array.isArray(c.conversations) ? c.conversations[0]?.id : c.conversations?.id;
      return {
        id: c.id,
        userAId: c.user_a_id,
        userBId: c.user_b_id,
        requestId: c.request_id,
        createdAt: c.created_at,
        peer: profileMap.get(peerId),
        conversationId: convId,
      };
    });

    return { incoming, outgoing, accepted, history };
  },

  async removeConnection(userId: string, connectionId: string): Promise<ActionResult> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("connections")
      .delete()
      .eq("id", connectionId)
      .or(`user_a_id.eq.${userId},user_b_id.eq.${userId}`);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  async listStudySessions(viewerId: string, filters: SessionFilters): Promise<StudySession[]> {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("study_sessions")
      .select(`*, campus_locations(name), session_participants(user_id, status), profiles!study_sessions_host_id_fkey(${PROFILE_SELECT})`)
      .eq("status", "upcoming")
      .gte("starts_at", new Date(Date.now() - 30 * 60 * 1000).toISOString())
      .order("starts_at", { ascending: true });

    if (filters.date) query = query.eq("session_date", filters.date);
    if (filters.locationId) query = query.eq("location_id", filters.locationId);
    if (filters.sessionType) query = query.eq("session_type", filters.sessionType);

    const { data: rows } = await query;
    return (rows ?? [])
      .filter((s: any) => {
        if (filters.onlyMine) {
          const isPart = s.host_id === viewerId || (s.session_participants ?? []).some((p: any) => p.user_id === viewerId && ["confirmed", "pending"].includes(p.status));
          if (!isPart) return false;
        }
        if (filters.search) {
          const q = filters.search.toLowerCase();
          return `${s.title} ${s.description} ${s.subject_tag ?? ""}`.toLowerCase().includes(q);
        }
        return true;
      })
      .map((s: any): StudySession => {
        const parts = s.session_participants ?? [];
        const viewerPart = parts.find((p: any) => p.user_id === viewerId);
        return {
          id: s.id,
          collegeId: s.college_id,
          hostId: s.host_id,
          host: s.profiles ? mapProfileRow(s.profiles, false) : undefined,
          title: s.title,
          description: s.description,
          sessionDate: s.session_date,
          startTime: String(s.start_time).slice(0, 5),
          startsAt: s.starts_at,
          durationMinutes: s.duration_minutes,
          locationId: s.location_id,
          locationName: s.campus_locations?.name ?? "Campus",
          sessionType: s.session_type,
          maxParticipants: s.max_participants,
          confirmedCount: parts.filter((p: any) => p.status === "confirmed").length,
          pendingCount: parts.filter((p: any) => p.status === "pending").length,
          subjectTag: s.subject_tag,
          approvalRequired: s.approval_required,
          status: s.status,
          viewerStatus: viewerPart?.status ?? null,
          createdAt: s.created_at,
        };
      });
  },

  async getStudySessionDetail(viewerId: string, sessionId: string): Promise<ActionResult<StudySession>> {
    const supabase = await createSupabaseServerClient();
    const { data: s, error } = await supabase
      .from("study_sessions")
      .select(`*, campus_locations(name), session_participants(user_id, status, joined_at, profiles(${PROFILE_SELECT})), profiles!study_sessions_host_id_fkey(${PROFILE_SELECT})`)
      .eq("id", sessionId)
      .maybeSingle();

    if (error || !s) return { ok: false, error: "Study session not found." };
    const parts = s.session_participants ?? [];
    const viewerPart = parts.find((p: any) => p.user_id === viewerId);

    return {
      ok: true,
      data: {
        id: s.id,
        collegeId: s.college_id,
        hostId: s.host_id,
        host: s.profiles ? mapProfileRow(s.profiles, false) : undefined,
        title: s.title,
        description: s.description,
        sessionDate: s.session_date,
        startTime: String(s.start_time).slice(0, 5),
        startsAt: s.starts_at,
        durationMinutes: s.duration_minutes,
        locationId: s.location_id,
        locationName: s.campus_locations?.name ?? "Campus",
        sessionType: s.session_type,
        maxParticipants: s.max_participants,
        confirmedCount: parts.filter((p: any) => p.status === "confirmed").length,
        subjectTag: s.subject_tag,
        approvalRequired: s.approval_required,
        status: s.status,
        viewerStatus: viewerPart?.status ?? null,
        participants: parts
          .filter((p: any) => s.host_id === viewerId ? ["confirmed", "pending"].includes(p.status) : p.status === "confirmed")
          .map((p: any) => ({
            userId: p.user_id,
            status: p.status,
            joinedAt: p.joined_at,
            profile: mapProfileRow(p.profiles, false),
          })),
        createdAt: s.created_at,
      },
    };
  },

  async createStudySession(hostId: string, input: any): Promise<ActionResult<StudySession>> {
    const timeCheck = validateStudySessionTime(input.sessionDate, input.startTime);
    if (!timeCheck.ok) return { ok: false, error: timeCheck.error };

    const supabase = await createSupabaseServerClient();
    const { data: hostProf } = await supabase.from("profiles").select("college_id").eq("id", hostId).single();
    const { data: created, error } = await supabase
      .from("study_sessions")
      .insert({
        college_id: hostProf!.college_id,
        host_id: hostId,
        title: input.title.trim(),
        description: input.description.trim(),
        session_date: input.sessionDate,
        start_time: input.startTime,
        starts_at: timeCheck.data!.startsAtIso,
        duration_minutes: input.durationMinutes,
        location_id: input.locationId,
        session_type: input.sessionType,
        max_participants: input.maxParticipants,
        subject_tag: input.subjectTag?.trim() || null,
        approval_required: input.approvalRequired,
      })
      .select("id")
      .single();

    if (error || !created) return { ok: false, error: error?.message ?? "Failed to create session." };
    await supabase.from("session_participants").insert({
      session_id: created.id,
      user_id: hostId,
      status: "confirmed",
    });

    return this.getStudySessionDetail(hostId, created.id);
  },

  async updateStudySession(hostId: string, sessionId: string, input: any): Promise<ActionResult<StudySession>> {
    const timeCheck = validateStudySessionTime(input.sessionDate, input.startTime);
    if (!timeCheck.ok) return { ok: false, error: timeCheck.error };
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("study_sessions")
      .update({
        title: input.title.trim(),
        description: input.description.trim(),
        session_date: input.sessionDate,
        start_time: input.startTime,
        starts_at: timeCheck.data!.startsAtIso,
        duration_minutes: input.durationMinutes,
        location_id: input.locationId,
        session_type: input.sessionType,
        max_participants: input.maxParticipants,
        subject_tag: input.subjectTag?.trim() || null,
        approval_required: input.approvalRequired,
      })
      .eq("id", sessionId)
      .eq("host_id", hostId);
    if (error) return { ok: false, error: error.message };
    return this.getStudySessionDetail(hostId, sessionId);
  },

  async cancelStudySession(hostId: string, sessionId: string): Promise<ActionResult> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("study_sessions")
      .update({ status: "cancelled" })
      .eq("id", sessionId)
      .eq("host_id", hostId);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  async joinStudySession(_userId: string, sessionId: string): Promise<ActionResult<{ status: SessionParticipantStatus }>> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("join_study_session", { p_session_id: sessionId });
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: { status: data as SessionParticipantStatus } };
  },

  async leaveStudySession(userId: string, sessionId: string): Promise<ActionResult> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("session_participants")
      .update({ status: "left" })
      .eq("session_id", sessionId)
      .eq("user_id", userId);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  async manageSessionParticipant(
    hostId: string,
    sessionId: string,
    targetUserId: string,
    action: "approve" | "decline" | "remove"
  ): Promise<ActionResult> {
    const supabase = await createSupabaseServerClient();
    const nextStatus = action === "approve" ? "confirmed" : action === "decline" ? "declined" : "removed";
    const { error } = await supabase
      .from("session_participants")
      .update({ status: nextStatus })
      .eq("session_id", sessionId)
      .eq("user_id", targetUserId);
    if (error) return { ok: false, error: error.message };
    void hostId;
    return { ok: true };
  },

  async findRouletteMatches(userId: string, criteria: RouletteCriteria) {
    const feed = await this.getDiscoveryFeed(userId, { page: 1, pageSize: 24 });
    const supabase = await createSupabaseServerClient();
    const { data: viewerRow } = await supabase.from("profiles").select(PROFILE_SELECT).eq("id", userId).single();
    const viewer = mapProfileRow(viewerRow, true);

    const studentMatches = feed.candidates
      .filter((c) => c.profile.preferences?.studyRouletteOptIn)
      .map((c) => {
        const { score, matchReasons } = scoreRouletteStudent(viewer, c.profile, criteria);
        return {
          profile: c.profile,
          score,
          matchReasons,
          connectionStatus: c.connectionStatus,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    const sessions = await this.listStudySessions(userId, {});
    const sessionMatches = sessions
      .filter((s) => s.hostId !== userId && s.confirmedCount < s.maxParticipants)
      .map((session) => {
        const { score, matchReasons } = scoreRouletteSession(session, criteria);
        return { session, score, matchReasons };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    return { studentMatches, sessionMatches };
  },

  async listConversations(userId: string): Promise<ConversationSummary[]> {
    const supabase = await createSupabaseServerClient();
    const { data: convRows } = await supabase
      .from("conversations")
      .select(`
        id,
        connection_id,
        last_message_at,
        created_at,
        conversation_participants ( user_id, last_read_at ),
        connections ( user_a_id, user_b_id )
      `)
      .order("last_message_at", { ascending: false, nullsFirst: false });

    const summaries: ConversationSummary[] = [];
    for (const c of convRows ?? []) {
      const conn = Array.isArray(c.connections) ? c.connections[0] : c.connections;
      if (!conn) continue;
      const peerId = conn.user_a_id === userId ? conn.user_b_id : conn.user_a_id;
      const [{ data: peerRow }, { data: msgRows }] = await Promise.all([
        supabase.from("profiles").select(PROFILE_SELECT).eq("id", peerId).maybeSingle(),
        supabase.from("messages").select("*").eq("conversation_id", c.id).is("deleted_at", null).order("created_at", { ascending: false }).limit(20),
      ]);
      if (!peerRow) continue;
      const viewerPart = (c.conversation_participants ?? []).find((p: any) => p.user_id === userId);
      const unreadCount = (msgRows ?? []).filter(
        (m: any) =>
          m.sender_id !== userId &&
          (!viewerPart?.last_read_at || new Date(m.created_at) > new Date(viewerPart.last_read_at))
      ).length;
      const lastMsg = msgRows?.[0];
      summaries.push({
        id: c.id,
        connectionId: c.connection_id,
        peer: mapProfileRow(peerRow, false),
        lastMessageAt: lastMsg?.created_at ?? c.created_at,
        lastMessagePreview: lastMsg?.body ?? null,
        unreadCount,
      });
    }
    return summaries;
  },

  async getConversationWithMessages(userId: string, conversationId: string) {
    const supabase = await createSupabaseServerClient();
    const { data: conv } = await supabase
      .from("conversations")
      .select("*, connections(user_a_id, user_b_id)")
      .eq("id", conversationId)
      .maybeSingle();

    if (!conv) return { ok: false as const, error: "Conversation not found or unauthorized." };
    const conn = Array.isArray(conv.connections) ? conv.connections[0] : conv.connections;
    const peerId = conn.user_a_id === userId ? conn.user_b_id : conn.user_a_id;

    const [{ data: peerRow }, { data: msgRows }] = await Promise.all([
      supabase.from("profiles").select(PROFILE_SELECT).eq("id", peerId).maybeSingle(),
      supabase.from("messages").select("*").eq("conversation_id", conversationId).is("deleted_at", null).order("created_at", { ascending: true }),
    ]);

    if (!peerRow) {
      return { ok: false as const, error: "Participant account is no longer available." };
    }

    await supabase
      .from("conversation_participants")
      .update({ last_read_at: new Date().toISOString() })
      .eq("conversation_id", conversationId)
      .eq("user_id", userId);

    const messages: ChatMessage[] = (msgRows ?? []).map((m: any) => ({
      id: m.id,
      conversationId: m.conversation_id,
      senderId: m.sender_id,
      body: m.body,
      createdAt: m.created_at,
      editedAt: m.edited_at,
      deletedAt: m.deleted_at,
    }));

    return {
      ok: true as const,
      data: {
        conversation: {
          id: conv.id,
          connectionId: conv.connection_id,
          peer: mapProfileRow(peerRow, false),
          lastMessageAt: conv.last_message_at ?? conv.created_at,
          lastMessagePreview: messages[messages.length - 1]?.body ?? null,
          unreadCount: 0,
        },
        messages,
      },
    };
  },

  async sendMessage(userId: string, conversationId: string, body: string): Promise<ActionResult<ChatMessage>> {
    const rl = checkRateLimit(`msg:${userId}`, 40, 60 * 1000);
    if (!rl.allowed) return { ok: false, error: `Slow down. Wait ${rl.retryAfterSeconds}s.` };
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("messages")
      .insert({ conversation_id: conversationId, sender_id: userId, body: body.trim() })
      .select("*")
      .single();
    if (error) return { ok: false, error: error.message };
    return {
      ok: true,
      data: {
        id: data.id,
        conversationId: data.conversation_id,
        senderId: data.sender_id,
        body: data.body,
        createdAt: data.created_at,
        editedAt: data.edited_at,
        deletedAt: data.deleted_at,
      },
    };
  },

  async listNotifications(userId: string): Promise<AppNotification[]> {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(60);

    return (data ?? []).map((n: any) => ({
      id: n.id,
      userId: n.user_id,
      type: n.type,
      title: n.title,
      body: n.body,
      linkUrl: n.link_url,
      actorId: n.actor_id,
      entityType: n.entity_type,
      entityId: n.entity_id,
      isRead: n.is_read,
      readAt: n.read_at,
      createdAt: n.created_at,
    }));
  },

  async markNotificationRead(userId: string, notificationId: string): Promise<ActionResult> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("id", notificationId)
      .eq("user_id", userId);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  async markAllNotificationsRead(userId: string): Promise<ActionResult> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("user_id", userId)
      .eq("is_read", false);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  async blockUser(blockerId: string, blockedId: string, reason?: string): Promise<ActionResult> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("user_blocks")
      .insert({ blocker_id: blockerId, blocked_id: blockedId, reason: reason?.trim() || null });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  async unblockUser(blockerId: string, blockedId: string): Promise<ActionResult> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("user_blocks")
      .delete()
      .eq("blocker_id", blockerId)
      .eq("blocked_id", blockedId);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  async listBlockedUsers(blockerId: string): Promise<UserBlock[]> {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from("user_blocks")
      .select(`*, profiles!user_blocks_blocked_id_fkey(${PROFILE_SELECT})`)
      .eq("blocker_id", blockerId);

    return (data ?? []).map((b: any) => ({
      id: b.id,
      blockerId: b.blocker_id,
      blockedId: b.blocked_id,
      reason: b.reason,
      createdAt: b.created_at,
      blockedProfile: b.profiles ? mapProfileRow(b.profiles, false) : undefined,
    }));
  },

  async submitReport(
    reporterId: string,
    input: {
      reportedUserId: string;
      category: ReportCategory;
      description: string;
      evidenceNotes?: string;
      contextType?: string;
      contextId?: string;
    }
  ): Promise<ActionResult<UserReport>> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("user_reports")
      .insert({
        reporter_id: reporterId,
        reported_user_id: input.reportedUserId,
        category: input.category,
        description: input.description.trim(),
        evidence_notes: input.evidenceNotes?.trim() || null,
        context_type: input.contextType || null,
        context_id: input.contextId || null,
      })
      .select("*")
      .single();
    if (error) return { ok: false, error: error.message };
    return {
      ok: true,
      data: {
        id: data.id,
        reporterId: data.reporter_id,
        reportedUserId: data.reported_user_id,
        category: data.category,
        description: data.description,
        evidenceNotes: data.evidence_notes,
        contextType: data.context_type,
        contextId: data.context_id,
        status: data.status,
        moderationNotes: data.moderation_notes,
        reviewedBy: data.reviewed_by,
        reviewedAt: data.reviewed_at,
        createdAt: data.created_at,
      },
    };
  },

  async deactivateAccount(userId: string): Promise<ActionResult> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("profiles").update({ account_status: "deactivated" }).eq("id", userId);
    if (error) return { ok: false, error: error.message };
    await supabase.auth.signOut();
    return { ok: true };
  },

  async requestAccountDeletion(userId: string, reason?: string): Promise<ActionResult> {
    const supabase = await createSupabaseServerClient();
    await supabase.from("profiles").update({ account_status: "deletion_requested" }).eq("id", userId);
    await supabase.from("account_private").update({ deletion_requested_at: new Date().toISOString(), deletion_reason: reason?.trim() || null }).eq("user_id", userId);
    await supabase.from("user_preferences").update({ discoverable: false }).eq("user_id", userId);
    await supabase.auth.signOut();
    return { ok: true };
  },

  async getAdminDashboardStats(adminId: string): Promise<ActionResult<AdminDashboardStats>> {
    const supabase = await createSupabaseServerClient();
    const { data: role } = await supabase.from("admin_roles").select("role").eq("user_id", adminId).maybeSingle();
    if (!role) return { ok: false, error: "Administrator access required." };

    const admin = createSupabaseAdminClient();
    const [
      { count: totalUsers },
      { count: verifiedUsers },
      { count: activeUsers },
      { count: pendingReports },
      { count: activeStudySessions },
    ] = await Promise.all([
      admin.from("profiles").select("*", { count: "exact", head: true }),
      admin.from("profiles").select("*", { count: "exact", head: true }).eq("email_verified", true),
      admin.from("profiles").select("*", { count: "exact", head: true }).eq("account_status", "active"),
      admin.from("user_reports").select("*", { count: "exact", head: true }).in("status", ["pending", "under_review"]),
      admin.from("study_sessions").select("*", { count: "exact", head: true }).eq("status", "upcoming"),
    ]);

    return {
      ok: true,
      data: {
        totalUsers: totalUsers ?? 0,
        verifiedUsers: verifiedUsers ?? 0,
        activeUsers: activeUsers ?? 0,
        pendingReports: pendingReports ?? 0,
        activeStudySessions: activeStudySessions ?? 0,
      },
    };
  },

  async adminSearchUsers(adminId: string, query: string): Promise<ActionResult<AdminUserSummary[]>> {
    const supabase = await createSupabaseServerClient();
    const { data: role } = await supabase.from("admin_roles").select("role").eq("user_id", adminId).maybeSingle();
    if (!role) return { ok: false, error: "Administrator access required." };

    const admin = createSupabaseAdminClient();
    const [{ data: rows }, { data: roleRows }] = await Promise.all([
      admin
        .from("profiles")
        .select("id, full_name, email_verified, onboarding_completed, account_status, suspended_until, created_at, academic_branches(code), academic_years(label), account_private(institutional_email)")
        .order("created_at", { ascending: false })
        .limit(100),
      admin.from("admin_roles").select("user_id, role"),
    ]);

    const roleMap = new Map<string, AdminRoleType>(
      (roleRows ?? []).map((ar: any) => [ar.user_id, ar.role as AdminRoleType])
    );

    const q = query.trim().toLowerCase();
    const users: AdminUserSummary[] = (rows ?? [])
      .map((r: any) => ({
        id: r.id,
        fullName: r.full_name,
        institutionalEmail: r.account_private?.institutional_email ?? "",
        branchCode: r.academic_branches?.code ?? null,
        academicYearLabel: r.academic_years?.label ?? null,
        emailVerified: r.email_verified,
        onboardingCompleted: r.onboarding_completed,
        accountStatus: r.account_status,
        suspendedUntil: r.suspended_until,
        adminRole: roleMap.get(r.id) ?? null,
        createdAt: r.created_at,
      }))
      .filter((u: AdminUserSummary) => !q || u.fullName.toLowerCase().includes(q) || u.institutionalEmail.toLowerCase().includes(q));

    return { ok: true, data: users };
  },

  async adminModerateUser(
    adminId: string,
    targetUserId: string,
    action: "warning" | "suspend" | "ban" | "restore",
    reason: string,
    suspendDays = 7
  ): Promise<ActionResult> {
    const supabase = await createSupabaseServerClient();
    const { data: role } = await supabase.from("admin_roles").select("role").eq("user_id", adminId).maybeSingle();
    if (!role) return { ok: false, error: "Administrator access required." };

    const admin = createSupabaseAdminClient();
    if (action === "suspend") {
      await admin.from("profiles").update({
        account_status: "suspended",
        suspended_until: new Date(Date.now() + suspendDays * 86400000).toISOString(),
      }).eq("id", targetUserId);
    } else if (action === "ban") {
      await admin.from("profiles").update({ account_status: "banned", suspended_until: null }).eq("id", targetUserId);
    } else if (action === "restore") {
      await admin.from("profiles").update({ account_status: "active", suspended_until: null }).eq("id", targetUserId);
    }

    await admin.from("notifications").insert({
      user_id: targetUserId,
      type: "moderation_update",
      title: `Account moderation notice (${action})`,
      body: reason,
      link_url: "/settings",
      actor_id: adminId,
    });

    await admin.from("moderation_actions").insert({
      admin_id: adminId,
      target_user_id: targetUserId,
      action_type: action,
      reason,
      metadata: { suspendDays },
    });

    return { ok: true };
  },

  async adminListReports(adminId: string, statusFilter?: ReportStatus): Promise<ActionResult<UserReport[]>> {
    const supabase = await createSupabaseServerClient();
    const { data: role } = await supabase.from("admin_roles").select("role").eq("user_id", adminId).maybeSingle();
    if (!role) return { ok: false, error: "Administrator access required." };

    const admin = createSupabaseAdminClient();
    let q = admin.from("user_reports").select("*").order("created_at", { ascending: false });
    if (statusFilter) q = q.eq("status", statusFilter);
    const { data } = await q;

    return {
      ok: true,
      data: (data ?? []).map((r: any) => ({
        id: r.id,
        reporterId: r.reporter_id,
        reportedUserId: r.reported_user_id,
        category: r.category,
        description: r.description,
        evidenceNotes: r.evidence_notes,
        contextType: r.context_type,
        contextId: r.context_id,
        status: r.status,
        moderationNotes: r.moderation_notes,
        reviewedBy: r.reviewed_by,
        reviewedAt: r.reviewed_at,
        createdAt: r.created_at,
      })),
    };
  },

  async adminUpdateReport(adminId: string, reportId: string, status: ReportStatus, moderationNotes: string): Promise<ActionResult> {
    const supabase = await createSupabaseServerClient();
    const { data: role } = await supabase.from("admin_roles").select("role").eq("user_id", adminId).maybeSingle();
    if (!role) return { ok: false, error: "Administrator access required." };

    const admin = createSupabaseAdminClient();
    await admin.from("user_reports").update({
      status,
      moderation_notes: moderationNotes,
      reviewed_by: adminId,
      reviewed_at: new Date().toISOString(),
    }).eq("id", reportId);

    await admin.from("moderation_actions").insert({
      admin_id: adminId,
      report_id: reportId,
      action_type: "report_status_change",
      reason: `Report marked as ${status}: ${moderationNotes}`,
    });

    return { ok: true };
  },

  async adminListSessions(adminId: string): Promise<ActionResult<StudySession[]>> {
    const supabase = await createSupabaseServerClient();
    const { data: role } = await supabase.from("admin_roles").select("role").eq("user_id", adminId).maybeSingle();
    if (!role) return { ok: false, error: "Administrator access required." };
    const sessions = await this.listStudySessions(adminId, {});
    return { ok: true, data: sessions };
  },

  async adminAddBranch(adminId: string, payload: { code: string; name: string; degreeType: string }): Promise<ActionResult<AcademicBranch>> {
    const supabase = await createSupabaseServerClient();
    const { data: role } = await supabase.from("admin_roles").select("role").eq("user_id", adminId).maybeSingle();
    if (!role) return { ok: false, error: "Administrator access required." };

    const admin = createSupabaseAdminClient();
    const { data: col } = await admin.from("colleges").select("id").limit(1).single();
    const { data, error } = await admin.from("academic_branches").insert({
      college_id: col!.id,
      code: payload.code.trim().toUpperCase(),
      name: payload.name.trim(),
      degree_type: payload.degreeType.trim() || "B.Tech",
    }).select("*").single();
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: { id: data.id, collegeId: data.college_id, code: data.code, name: data.name, degreeType: data.degree_type, isActive: data.is_active, sortOrder: data.sort_order } };
  },

  async adminAddLocation(adminId: string, payload: { name: string; building?: string; description?: string }): Promise<ActionResult<CampusLocation>> {
    const supabase = await createSupabaseServerClient();
    const { data: role } = await supabase.from("admin_roles").select("role").eq("user_id", adminId).maybeSingle();
    if (!role) return { ok: false, error: "Administrator access required." };

    const admin = createSupabaseAdminClient();
    const { data: col } = await admin.from("colleges").select("id").limit(1).single();
    const { data, error } = await admin.from("campus_locations").insert({
      college_id: col!.id,
      name: payload.name.trim(),
      building: payload.building?.trim() || null,
      description: payload.description?.trim() || null,
    }).select("*").single();
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: { id: data.id, collegeId: data.college_id, name: data.name, building: data.building, description: data.description, isActive: data.is_active } };
  },

  async adminAddAnnouncement(adminId: string, payload: { title: string; body: string }): Promise<ActionResult<PlatformAnnouncement>> {
    const supabase = await createSupabaseServerClient();
    const { data: role } = await supabase.from("admin_roles").select("role").eq("user_id", adminId).maybeSingle();
    if (!role) return { ok: false, error: "Administrator access required." };

    const admin = createSupabaseAdminClient();
    const { data: col } = await admin.from("colleges").select("id").limit(1).single();
    const { data, error } = await admin.from("platform_announcements").insert({
      college_id: col!.id,
      title: payload.title.trim(),
      body: payload.body.trim(),
      created_by: adminId,
    }).select("*").single();
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: { id: data.id, collegeId: data.college_id, title: data.title, body: data.body, isActive: data.is_active, createdAt: data.created_at } };
  },

  async adminListAuditLogs(adminId: string): Promise<ActionResult<ModerationAction[]>> {
    const supabase = await createSupabaseServerClient();
    const { data: role } = await supabase.from("admin_roles").select("role").eq("user_id", adminId).maybeSingle();
    if (!role) return { ok: false, error: "Administrator access required." };

    const admin = createSupabaseAdminClient();
    const { data } = await admin.from("moderation_actions").select("*").order("created_at", { ascending: false }).limit(100);
    return {
      ok: true,
      data: (data ?? []).map((m: any) => ({
        id: m.id,
        adminId: m.admin_id,
        targetUserId: m.target_user_id,
        reportId: m.report_id,
        actionType: m.action_type,
        reason: m.reason,
        metadata: m.metadata ?? {},
        createdAt: m.created_at,
      })),
    };
  },
};
