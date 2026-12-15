import { z } from "zod";

export const DEFAULT_ALLOWED_DOMAINS = ["nitj.ac.in"];
export const MAX_AVATAR_BYTES = 3 * 1024 * 1024; // 3 MB
export const ALLOWED_AVATAR_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const INTENTION_OPTIONS = [
  {
    value: "study_partner",
    label: "Study partner",
    description: "Find someone to focus alongside in the library or reading room.",
  },
  {
    value: "make_friends",
    label: "Make friends",
    description: "Meet friendly people from different branches and years.",
  },
  {
    value: "social_connections",
    label: "Social connections",
    description: "Have thoughtful conversations and build organic campus bonds.",
  },
  {
    value: "open_to_anything",
    label: "Open to anything",
    description: "Open to studying, campus hangouts, or wherever good conversations lead.",
  },
] as const;

export const STUDY_STYLE_OPTIONS = [
  { value: "silent_study", label: "Silent study" },
  { value: "collaborative_study", label: "Collaborative study" },
  { value: "casual_study_and_conversation", label: "Casual study and conversation" },
  { value: "group_study", label: "Group study" },
  { value: "coffee_and_study", label: "Coffee and study" },
] as const;

export const STUDY_TIMING_OPTIONS = [
  "Morning (9 AM - 12 PM)",
  "Afternoon (2 PM - 5 PM)",
  "Evening (5 PM - 8 PM)",
  "Night (8 PM - 11 PM)",
  "Weekends",
] as const;

export const REPORT_CATEGORY_OPTIONS = [
  { value: "harassment", label: "Harassment" },
  { value: "spam", label: "Spam" },
  { value: "impersonation", label: "Impersonation" },
  { value: "inappropriate_behaviour", label: "Inappropriate behaviour" },
  { value: "unwanted_advances", label: "Unwanted advances" },
  { value: "fake_profile", label: "Fake profile" },
  { value: "other", label: "Other violations" },
] as const;

export function normalizeInstitutionalEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function getEmailDomain(email: string): string {
  const normalized = normalizeInstitutionalEmail(email);
  const parts = normalized.split("@");
  return parts.length === 2 ? parts[1] : "";
}

export function isAllowedInstitutionalEmail(
  email: string,
  allowedDomains: string[] = DEFAULT_ALLOWED_DOMAINS
): boolean {
  const normalized = normalizeInstitutionalEmail(email);
  const basicEmailCheck = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
  if (!basicEmailCheck) return false;
  const domain = getEmailDomain(normalized);
  return allowedDomains.map((d) => d.toLowerCase().trim()).includes(domain);
}

export function validateAvatarFile(
  mimeType: string,
  sizeBytes: number
): { valid: true } | { valid: false; error: string } {
  if (
    !ALLOWED_AVATAR_MIME_TYPES.includes(
      mimeType as (typeof ALLOWED_AVATAR_MIME_TYPES)[number]
    )
  ) {
    return {
      valid: false,
      error: "Profile image must be a JPG, PNG, or WebP file.",
    };
  }
  if (sizeBytes <= 0 || sizeBytes > MAX_AVATAR_BYTES) {
    return {
      valid: false,
      error: "Profile image must be under 3 MB.",
    };
  }
  return { valid: true };
}

export const institutionalEmailSchema = z
  .string()
  .trim()
  .email("Please enter a valid email address.")
  .transform(normalizeInstitutionalEmail)
  .refine(
    (val) => isAllowedInstitutionalEmail(val),
    "OFFSCRIPT is currently open exclusively to NIT Jalandhar students with a @nitj.ac.in email address."
  );

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long.")
  .max(72, "Password cannot exceed 72 characters.")
  .regex(/[A-Za-z]/, "Password must include at least one letter.")
  .regex(/[0-9]/, "Password must include at least one number.");

export const signupSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80, "Full name cannot exceed 80 characters."),
  email: institutionalEmailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: institutionalEmailSchema,
  password: z.string().min(1, "Password is required."),
});

export const forgotPasswordSchema = z.object({
  email: institutionalEmailSchema,
});

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const intentionEnum = z.enum([
  "study_partner",
  "make_friends",
  "social_connections",
  "open_to_anything",
]);

export const studyStyleEnum = z.enum([
  "silent_study",
  "collaborative_study",
  "casual_study_and_conversation",
  "group_study",
  "coffee_and_study",
]);

export const onboardingSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required.").max(80),
  avatarUrl: z
    .string()
    .trim()
    .min(1, "Please upload or choose a profile picture."),
  branchId: z.string().min(1, "Please select your academic branch."),
  academicYearId: z.string().min(1, "Please select your current academic year."),
  bio: z
    .string()
    .trim()
    .min(15, "Share a short introduction (at least 15 characters).")
    .max(400, "Introduction cannot exceed 400 characters."),
  interestIds: z
    .array(z.string())
    .min(2, "Select at least 2 interests to help others discover you.")
    .max(8, "Please select up to 8 interests."),
  intentions: z
    .array(intentionEnum)
    .min(1, "Select at least one connection intention."),
  instagramUsername: z
    .string()
    .trim()
    .max(60)
    .regex(
      /^[a-zA-Z0-9._]*$/,
      "Instagram handle can only contain letters, numbers, dots, and underscores."
    )
    .optional()
    .or(z.literal("")),
  hobbies: z.array(z.string().trim().max(40)).max(8).optional().default([]),
  favouriteMusic: z.string().trim().max(140).optional().or(z.literal("")),
  favouriteMovies: z.string().trim().max(140).optional().or(z.literal("")),
  preferredStudyTimings: z.array(z.string()).max(5).optional().default([]),
  preferredStudyLocationId: z.string().optional().or(z.literal("")),
  preferredStudyStyle: studyStyleEnum.optional().nullable(),
  availabilityNote: z.string().trim().max(180).optional().or(z.literal("")),
  availabilitySlots: z
    .array(
      z.object({
        day: z.string().trim().min(2).max(16),
        window: z.string().trim().min(3).max(40),
      })
    )
    .max(10)
    .optional()
    .default([]),
});

export const profileUpdateSchema = onboardingSchema.partial().extend({
  fullName: z.string().trim().min(2).max(80),
  bio: z.string().trim().min(15).max(400),
  intentions: z.array(intentionEnum).min(1),
});

export const connectionRequestSchema = z.object({
  receiverId: z.string().min(1),
  introNote: z
    .string()
    .trim()
    .max(280, "Intro note cannot exceed 280 characters.")
    .optional()
    .or(z.literal("")),
});

export const messageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Message cannot be empty.")
    .max(2000, "Message cannot exceed 2000 characters."),
});

export const studySessionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Session title must be at least 3 characters.")
    .max(120, "Session title cannot exceed 120 characters."),
  description: z
    .string()
    .trim()
    .min(10, "Please describe what you plan to study or the vibe of the session.")
    .max(600, "Description cannot exceed 600 characters."),
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format."),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format."),
  durationMinutes: z.coerce
    .number()
    .int()
    .min(15, "Duration must be at least 15 minutes.")
    .max(480, "Duration cannot exceed 8 hours."),
  locationId: z.string().min(1, "Select an approved campus location."),
  sessionType: studyStyleEnum,
  maxParticipants: z.coerce
    .number()
    .int()
    .min(2, "A session must allow at least 2 participants including you.")
    .max(30, "Maximum session capacity is 30 participants."),
  subjectTag: z.string().trim().max(80).optional().or(z.literal("")),
  approvalRequired: z.boolean().default(false),
});

export const reportSchema = z.object({
  reportedUserId: z.string().min(1),
  category: z.enum([
    "harassment",
    "spam",
    "impersonation",
    "inappropriate_behaviour",
    "unwanted_advances",
    "fake_profile",
    "other",
  ]),
  description: z
    .string()
    .trim()
    .min(10, "Please provide at least 10 characters describing what happened.")
    .max(1200, "Description cannot exceed 1200 characters."),
  evidenceNotes: z.string().trim().max(600).optional().or(z.literal("")),
  contextType: z.string().trim().max(40).optional(),
  contextId: z.string().optional(),
});

export const rouletteQuerySchema = z.object({
  timeMode: z.enum(["now", "later_today", "this_week"]).default("now"),
  sessionType: studyStyleEnum.default("casual_study_and_conversation"),
  durationMinutes: z.coerce.number().int().min(30).max(240).default(60),
  subject: z.string().trim().max(80).optional().or(z.literal("")),
  groupPreference: z.enum(["individual", "group", "either"]).default("either"),
});
