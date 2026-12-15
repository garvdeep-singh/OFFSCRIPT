import crypto from "crypto";
import fs from "fs";
import path from "path";
import { cookies } from "next/headers";
import type {
  AcademicBranch,
  AcademicYear,
  AccountStatus,
  AdminRoleType,
  AppNotification,
  CampusLocation,
  ChatMessage,
  College,
  Connection,
  ConnectionIntention,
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
  StudyStyle,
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
  canApproveSessionParticipant,
  canCreateConnectionRequest,
  canJoinStudySession,
  checkRateLimit,
  validateConnectionRequestTransition,
  validateStudySessionTime,
} from "@/lib/domain/state-machines";
import {
  isAllowedInstitutionalEmail,
  normalizeInstitutionalEmail,
  validateAvatarFile,
} from "@/lib/domain/validation";
import type {
  ActionResult,
  AdminDashboardStats,
  AdminUserSummary,
  CampusMetadata,
  DiscoveryFilters,
  SessionActor,
  SessionFilters,
} from "./repo-types";

const SESSION_COOKIE_NAME = "offscript_local_session";

function getStoreDir(): string {
  return (
    process.env.OFFSCRIPT_LOCAL_DATA_DIR ||
    path.join(process.cwd(), ".offscript-local-data")
  );
}

function getStorePath(): string {
  return path.join(getStoreDir(), "store.json");
}

function getAuthSecret(): string {
  return (
    process.env.OFFSCRIPT_LOCAL_AUTH_SECRET ||
    "offscript-local-dev-only-secret-change-in-prod-32chars"
  );
}

function hashPassword(password: string, salt?: string): string {
  const actualSalt = salt ?? crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, actualSalt, 64).toString("hex");
  return `${actualSalt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHash] = stored.split(":");
  if (!salt || !expectedHash) return false;
  const actualHash = crypto.scryptSync(password, salt, 64).toString("hex");
  return crypto.timingSafeEqual(
    Buffer.from(actualHash, "hex"),
    Buffer.from(expectedHash, "hex")
  );
}

function signToken(payload: string): string {
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifySignedToken(token: string): string | null {
  const lastDot = token.lastIndexOf(".");
  if (lastDot === -1) return null;
  const payload = token.slice(0, lastDot);
  const sig = token.slice(lastDot + 1);
  const expected = crypto
    .createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  return payload;
}

interface LocalAuthUser {
  id: string;
  email: string;
  passwordHash: string;
  emailVerified: boolean;
  verificationToken: string | null;
  resetToken: string | null;
  createdAt: string;
}

interface LocalProfileRecord {
  id: string;
  collegeId: string;
  fullName: string;
  avatarUrl: string | null;
  branchId: string | null;
  academicYearId: string | null;
  bio: string;
  intentions: ConnectionIntention[];
  interestIds: string[];
  hobbies: string[];
  favouriteMusic: string | null;
  favouriteMovies: string | null;
  instagramUsername: string | null;
  preferredStudyTimings: string[];
  preferredStudyLocationId: string | null;
  preferredStudyStyle: StudyStyle | null;
  availabilityNote: string | null;
  availabilitySlots: { day: string; window: string }[];
  onboardingCompleted: boolean;
  emailVerified: boolean;
  accountStatus: AccountStatus;
  suspendedUntil: string | null;
  deletionReason: string | null;
  lastActiveAt: string;
  createdAt: string;
}

interface LocalConversation {
  id: string;
  connectionId: string;
  lastMessageAt: string | null;
  createdAt: string;
  participants: Array<{
    userId: string;
    lastReadAt: string | null;
  }>;
}

interface LocalStudySessionRecord {
  id: string;
  collegeId: string;
  hostId: string;
  title: string;
  description: string;
  sessionDate: string;
  startTime: string;
  startsAt: string;
  durationMinutes: number;
  locationId: string;
  sessionType: StudyStyle;
  maxParticipants: number;
  subjectTag: string | null;
  approvalRequired: boolean;
  status: "upcoming" | "cancelled" | "completed";
  createdAt: string;
  participants: Array<{
    userId: string;
    status: SessionParticipantStatus;
    joinedAt: string;
  }>;
}

interface LocalDatabaseState {
  college: College;
  branches: AcademicBranch[];
  academicYears: AcademicYear[];
  locations: CampusLocation[];
  sessionTypes: SessionTypeConfig[];
  interests: Interest[];
  announcements: PlatformAnnouncement[];
  authUsers: LocalAuthUser[];
  profiles: LocalProfileRecord[];
  preferences: UserPreferences[];
  skips: Array<{ userId: string; skippedUserId: string; createdAt: string }>;
  connectionRequests: ConnectionRequest[];
  connections: Connection[];
  conversations: LocalConversation[];
  messages: ChatMessage[];
  studySessions: LocalStudySessionRecord[];
  notifications: AppNotification[];
  blocks: UserBlock[];
  reports: UserReport[];
  adminRoles: Array<{ userId: string; role: AdminRoleType; createdAt: string }>;
  moderationActions: ModerationAction[];
}

function createInitialLocalState(): LocalDatabaseState {
  const collegeId = "11111111-1111-4111-8111-111111111111";
  const branches: AcademicBranch[] = [
    { id: "br-cse", collegeId, code: "CSE", name: "Computer Science and Engineering", degreeType: "B.Tech", isActive: true, sortOrder: 1 },
    { id: "br-ece", collegeId, code: "ECE", name: "Electronics and Communication Engineering", degreeType: "B.Tech", isActive: true, sortOrder: 2 },
    { id: "br-it", collegeId, code: "IT", name: "Information Technology", degreeType: "B.Tech", isActive: true, sortOrder: 3 },
    { id: "br-ee", collegeId, code: "EE", name: "Electrical Engineering", degreeType: "B.Tech", isActive: true, sortOrder: 4 },
    { id: "br-me", collegeId, code: "ME", name: "Mechanical Engineering", degreeType: "B.Tech", isActive: true, sortOrder: 5 },
    { id: "br-ce", collegeId, code: "CE", name: "Civil Engineering", degreeType: "B.Tech", isActive: true, sortOrder: 6 },
    { id: "br-che", collegeId, code: "CHE", name: "Chemical Engineering", degreeType: "B.Tech", isActive: true, sortOrder: 7 },
    { id: "br-bt", collegeId, code: "BT", name: "Biotechnology", degreeType: "B.Tech", isActive: true, sortOrder: 8 },
    { id: "br-ipe", collegeId, code: "IPE", name: "Industrial and Production Engineering", degreeType: "B.Tech", isActive: true, sortOrder: 9 },
    { id: "br-ice", collegeId, code: "ICE", name: "Instrumentation and Control Engineering", degreeType: "B.Tech", isActive: true, sortOrder: 10 },
    { id: "br-tt", collegeId, code: "TT", name: "Textile Technology", degreeType: "B.Tech", isActive: true, sortOrder: 11 },
    { id: "br-ds", collegeId, code: "DS", name: "Data Science and Engineering", degreeType: "B.Tech", isActive: true, sortOrder: 12 },
    { id: "br-mtech", collegeId, code: "MTECH", name: "Postgraduate Engineering (M.Tech)", degreeType: "M.Tech", isActive: true, sortOrder: 13 },
    { id: "br-msc", collegeId, code: "MSC", name: "Master of Science (M.Sc)", degreeType: "M.Sc", isActive: true, sortOrder: 14 },
    { id: "br-mba", collegeId, code: "MBA", name: "Master of Business Administration", degreeType: "MBA", isActive: true, sortOrder: 15 },
    { id: "br-phd", collegeId, code: "PHD", name: "Doctoral Research (Ph.D)", degreeType: "Ph.D", isActive: true, sortOrder: 16 },
  ];

  const academicYears: AcademicYear[] = [
    { id: "yr-1", collegeId, label: "1st Year", yearNumber: 1, isActive: true, sortOrder: 1 },
    { id: "yr-2", collegeId, label: "2nd Year", yearNumber: 2, isActive: true, sortOrder: 2 },
    { id: "yr-3", collegeId, label: "3rd Year", yearNumber: 3, isActive: true, sortOrder: 3 },
    { id: "yr-4", collegeId, label: "4th Year", yearNumber: 4, isActive: true, sortOrder: 4 },
    { id: "yr-5", collegeId, label: "Postgraduate / Research", yearNumber: 5, isActive: true, sortOrder: 5 },
  ];

  const locations: CampusLocation[] = [
    { id: "loc-lib", collegeId, name: "Central Library", building: "Main Campus", description: "Primary library study space for quiet and collaborative sessions.", isActive: true },
    { id: "loc-read", collegeId, name: "Reading Room", building: "Library Wing", description: "Dedicated quiet reading area for focused solo or silent group work.", isActive: true },
    { id: "loc-commons", collegeId, name: "Campus Commons / Courtyard", building: "Academic Block", description: "Open public campus space suited for casual conversation and group brainstorming.", isActive: true },
  ];

  const sessionTypes: SessionTypeConfig[] = [
    { id: "st-1", slug: "silent_study", label: "Silent study", description: "Quiet parallel focus with zero distractions.", isActive: true, sortOrder: 1 },
    { id: "st-2", slug: "collaborative_study", label: "Collaborative study", description: "Problem solving, peer review, and whiteboarding together.", isActive: true, sortOrder: 2 },
    { id: "st-3", slug: "casual_study_and_conversation", label: "Casual study and conversation", description: "Light studying paired with relaxed conversation.", isActive: true, sortOrder: 3 },
    { id: "st-4", slug: "group_study", label: "Group study", description: "Small group exam prep, projects, or shared topics.", isActive: true, sortOrder: 4 },
    { id: "st-5", slug: "coffee_and_study", label: "Coffee and study", description: "Low-pressure study break or reading over coffee.", isActive: true, sortOrder: 5 },
  ];

  const interests: Interest[] = [
    { id: "int-1", name: "Competitive Programming", category: "academics", isActive: true },
    { id: "int-2", name: "Systems & Cloud", category: "academics", isActive: true },
    { id: "int-3", name: "Machine Learning", category: "academics", isActive: true },
    { id: "int-4", name: "Product Design", category: "creative", isActive: true },
    { id: "int-5", name: "Photography", category: "creative", isActive: true },
    { id: "int-6", name: "Indie Music", category: "culture", isActive: true },
    { id: "int-7", name: "Cinema & Storytelling", category: "culture", isActive: true },
    { id: "int-8", name: "Fiction & Essays", category: "reading", isActive: true },
    { id: "int-9", name: "Non-Fiction & Psychology", category: "reading", isActive: true },
    { id: "int-10", name: "Entrepreneurship", category: "career", isActive: true },
    { id: "int-11", name: "Robotics & Hardware", category: "academics", isActive: true },
    { id: "int-12", name: "Badminton", category: "sports", isActive: true },
    { id: "int-13", name: "Table Tennis", category: "sports", isActive: true },
    { id: "int-14", name: "Running & Fitness", category: "sports", isActive: true },
    { id: "int-15", name: "Chess", category: "hobbies", isActive: true },
    { id: "int-16", name: "Sketching & Illustration", category: "creative", isActive: true },
    { id: "int-17", name: "Debate & MUN", category: "campus", isActive: true },
    { id: "int-18", name: "Open Source", category: "academics", isActive: true },
    { id: "int-19", name: "Finance & Markets", category: "academics", isActive: true },
    { id: "int-20", name: "Specialty Coffee", category: "lifestyle", isActive: true },
  ];

  const now = new Date();
  const nowIso = now.toISOString();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tomorrowDate = tomorrow.toISOString().slice(0, 10);
  const tomorrowStartsAt = new Date(`${tomorrowDate}T17:30:00`).toISOString();

  const demoPasswordHash = hashPassword("OffscriptDemo!2026");

  // Clearly labelled local-dev demo accounts
  const u1 = "demo-user-aarav";
  const u2 = "demo-user-meera";
  const u3 = "demo-user-kabir";
  const uAdmin = "demo-user-admin";

  return {
    college: {
      id: collegeId,
      name: "Dr B R Ambedkar National Institute of Technology Jalandhar",
      shortName: "NIT Jalandhar",
      emailDomain: "nitj.ac.in",
      city: "Jalandhar",
      isActive: true,
    },
    branches,
    academicYears,
    locations,
    sessionTypes,
    interests,
    announcements: [
      {
        id: "ann-1",
        collegeId,
        title: "Welcome to OFFSCRIPT Local Preview",
        body: "Always meet in public campus spaces such as the Central Library or Reading Room, and use report/block controls whenever needed.",
        isActive: true,
        createdAt: nowIso,
      },
    ],
    authUsers: [
      { id: u1, email: "demo.aarav@nitj.ac.in", passwordHash: demoPasswordHash, emailVerified: true, verificationToken: null, resetToken: null, createdAt: nowIso },
      { id: u2, email: "demo.meera@nitj.ac.in", passwordHash: demoPasswordHash, emailVerified: true, verificationToken: null, resetToken: null, createdAt: nowIso },
      { id: u3, email: "demo.kabir@nitj.ac.in", passwordHash: demoPasswordHash, emailVerified: true, verificationToken: null, resetToken: null, createdAt: nowIso },
      { id: uAdmin, email: "demo.admin@nitj.ac.in", passwordHash: demoPasswordHash, emailVerified: true, verificationToken: null, resetToken: null, createdAt: nowIso },
    ],
    profiles: [
      {
        id: u1,
        collegeId,
        fullName: "[Demo] Aarav Sharma",
        avatarUrl: "/avatars/demo-1.svg",
        branchId: "br-cse",
        academicYearId: "yr-3",
        bio: "Local dev demo profile. Studying distributed systems, sketching in margins, and looking for quiet evening library sprints.",
        intentions: ["study_partner", "make_friends"],
        interestIds: ["int-2", "int-4", "int-6", "int-7", "int-12"],
        hobbies: ["Sketching", "Badminton"],
        favouriteMusic: "Prateek Kuhad, Khruangbin",
        favouriteMovies: "Past Lives, Before Sunrise",
        instagramUsername: null,
        preferredStudyTimings: ["Evening (5 PM - 8 PM)", "Night (8 PM - 11 PM)"],
        preferredStudyLocationId: "loc-lib",
        preferredStudyStyle: "silent_study",
        availabilityNote: "Weekdays after 5 PM at Central Library",
        availabilitySlots: [{ day: "Mon", window: "17:00-20:00" }, { day: "Wed", window: "17:00-20:00" }],
        onboardingCompleted: true,
        emailVerified: true,
        accountStatus: "active",
        suspendedUntil: null,
        deletionReason: null,
        lastActiveAt: nowIso,
        createdAt: nowIso,
      },
      {
        id: u2,
        collegeId,
        fullName: "[Demo] Meera Nair",
        avatarUrl: "/avatars/demo-2.svg",
        branchId: "br-ece",
        academicYearId: "yr-2",
        bio: "Local dev demo profile. Signal processing & product design enthusiast. Usually reading essays or working through problem sets.",
        intentions: ["study_partner", "social_connections"],
        interestIds: ["int-4", "int-5", "int-6", "int-8", "int-15"],
        hobbies: ["Photography", "Chess"],
        favouriteMusic: "Lifafa, Men I Trust",
        favouriteMovies: "Lost in Translation",
        instagramUsername: null,
        preferredStudyTimings: ["Afternoon (2 PM - 5 PM)", "Evening (5 PM - 8 PM)"],
        preferredStudyLocationId: "loc-read",
        preferredStudyStyle: "casual_study_and_conversation",
        availabilityNote: "Tue & Thu afternoons in the Reading Room",
        availabilitySlots: [{ day: "Tue", window: "14:00-18:00" }, { day: "Wed", window: "17:00-20:00" }],
        onboardingCompleted: true,
        emailVerified: true,
        accountStatus: "active",
        suspendedUntil: null,
        deletionReason: null,
        lastActiveAt: nowIso,
        createdAt: nowIso,
      },
      {
        id: u3,
        collegeId,
        fullName: "[Demo] Kabir Verma",
        avatarUrl: "/avatars/demo-3.svg",
        branchId: "br-me",
        academicYearId: "yr-4",
        bio: "Local dev demo profile. Final-year ME student prepping interviews and always down for a 90-minute focus block or table tennis break.",
        intentions: ["make_friends", "open_to_anything"],
        interestIds: ["int-10", "int-11", "int-13", "int-14", "int-20"],
        hobbies: ["Running", "Table Tennis"],
        favouriteMusic: "The Strokes, Local Train",
        favouriteMovies: "Whiplash",
        instagramUsername: null,
        preferredStudyTimings: ["Morning (9 AM - 12 PM)", "Evening (5 PM - 8 PM)"],
        preferredStudyLocationId: "loc-lib",
        preferredStudyStyle: "collaborative_study",
        availabilityNote: "Flexible evenings around Central Library",
        availabilitySlots: [{ day: "Mon", window: "17:00-20:00" }, { day: "Fri", window: "16:00-19:00" }],
        onboardingCompleted: true,
        emailVerified: true,
        accountStatus: "active",
        suspendedUntil: null,
        deletionReason: null,
        lastActiveAt: nowIso,
        createdAt: nowIso,
      },
      {
        id: uAdmin,
        collegeId,
        fullName: "[Demo] Campus Moderator",
        avatarUrl: "/avatars/demo-admin.svg",
        branchId: "br-ds",
        academicYearId: "yr-4",
        bio: "Local dev demo moderator account for testing admin governance and moderation workflows.",
        intentions: ["study_partner"],
        interestIds: ["int-2", "int-3"],
        hobbies: ["Reading"],
        favouriteMusic: null,
        favouriteMovies: null,
        instagramUsername: null,
        preferredStudyTimings: ["Evening (5 PM - 8 PM)"],
        preferredStudyLocationId: "loc-lib",
        preferredStudyStyle: "silent_study",
        availabilityNote: null,
        availabilitySlots: [],
        onboardingCompleted: true,
        emailVerified: true,
        accountStatus: "active",
        suspendedUntil: null,
        deletionReason: null,
        lastActiveAt: nowIso,
        createdAt: nowIso,
      },
    ],
    preferences: [
      {
        userId: u1,
        discoverable: true,
        showAvailability: true,
        showInstagram: false,
        showStudySessions: true,
        showMusicMovies: true,
        studyRouletteOptIn: true,
        rouletteWindow: "now",
        rouletteSessionType: "silent_study",
        rouletteDurationMinutes: 90,
        rouletteGroupPreference: "individual",
        rouletteSubject: "Systems & OS",
        preferredBranchIds: [],
        preferredYearIds: [],
        preferredIntentions: [],
      },
      {
        userId: u2,
        discoverable: true,
        showAvailability: true,
        showInstagram: false,
        showStudySessions: true,
        showMusicMovies: true,
        studyRouletteOptIn: true,
        rouletteWindow: "now",
        rouletteSessionType: "casual_study_and_conversation",
        rouletteDurationMinutes: 60,
        rouletteGroupPreference: "either",
        rouletteSubject: "Design & Signal Processing",
        preferredBranchIds: [],
        preferredYearIds: [],
        preferredIntentions: [],
      },
      {
        userId: u3,
        discoverable: true,
        showAvailability: true,
        showInstagram: false,
        showStudySessions: true,
        showMusicMovies: true,
        studyRouletteOptIn: true,
        rouletteWindow: "today_evening",
        rouletteSessionType: "collaborative_study",
        rouletteDurationMinutes: 90,
        rouletteGroupPreference: "group",
        rouletteSubject: "Aptitude & Projects",
        preferredBranchIds: [],
        preferredYearIds: [],
        preferredIntentions: [],
      },
      {
        userId: uAdmin,
        discoverable: false,
        showAvailability: false,
        showInstagram: false,
        showStudySessions: false,
        showMusicMovies: false,
        studyRouletteOptIn: false,
        rouletteWindow: "today_evening",
        rouletteSessionType: "silent_study",
        rouletteDurationMinutes: 60,
        rouletteGroupPreference: "individual",
        rouletteSubject: null,
        preferredBranchIds: [],
        preferredYearIds: [],
        preferredIntentions: [],
      },
    ],
    skips: [],
    connectionRequests: [],
    connections: [],
    conversations: [],
    messages: [],
    studySessions: [
      {
        id: "sess-demo-1",
        collegeId,
        hostId: u2,
        title: "[Demo] Quiet Reading & Essay Sprint",
        description: "90 minutes of uninterrupted reading or coursework in the Reading Room, followed by an optional 10-minute chat outside.",
        sessionDate: tomorrowDate,
        startTime: "17:30",
        startsAt: tomorrowStartsAt,
        durationMinutes: 90,
        locationId: "loc-read",
        sessionType: "casual_study_and_conversation",
        maxParticipants: 4,
        subjectTag: "Reading & Coursework",
        approvalRequired: false,
        status: "upcoming",
        createdAt: nowIso,
        participants: [{ userId: u2, status: "confirmed", joinedAt: nowIso }],
      },
    ],
    notifications: [],
    blocks: [],
    reports: [],
    adminRoles: [{ userId: uAdmin, role: "super_admin", createdAt: nowIso }],
    moderationActions: [],
  };
}

function readState(): LocalDatabaseState {
  const storePath = getStorePath();
  if (!fs.existsSync(storePath)) {
    fs.mkdirSync(path.dirname(storePath), { recursive: true });
    const initial = createInitialLocalState();
    fs.writeFileSync(storePath, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  const raw = fs.readFileSync(storePath, "utf8");
  return JSON.parse(raw) as LocalDatabaseState;
}

function writeState(state: LocalDatabaseState): void {
  const storePath = getStorePath();
  fs.mkdirSync(path.dirname(storePath), { recursive: true });
  fs.writeFileSync(storePath, JSON.stringify(state, null, 2), "utf8");
}

function hydrateProfile(
  state: LocalDatabaseState,
  rec: LocalProfileRecord,
  includePrivateForOwnerOrAdmin = false
): PublicProfile {
  const branch = state.branches.find((b) => b.id === rec.branchId);
  const year = state.academicYears.find((y) => y.id === rec.academicYearId);
  const loc = state.locations.find((l) => l.id === rec.preferredStudyLocationId);
  const prefs = state.preferences.find((p) => p.userId === rec.id);
  const interests = rec.interestIds
    .map((id) => state.interests.find((i) => i.id === id))
    .filter((i): i is Interest => Boolean(i));

  const allowAvail = includePrivateForOwnerOrAdmin || prefs?.showAvailability !== false;
  const allowIg = includePrivateForOwnerOrAdmin || prefs?.showInstagram === true;
  const allowMedia = includePrivateForOwnerOrAdmin || prefs?.showMusicMovies !== false;

  return {
    id: rec.id,
    collegeId: rec.collegeId,
    fullName: rec.fullName,
    avatarUrl: rec.avatarUrl,
    branchId: rec.branchId,
    branchCode: branch?.code ?? null,
    branchName: branch?.name ?? null,
    academicYearId: rec.academicYearId,
    academicYearLabel: year?.label ?? null,
    bio: rec.bio,
    intentions: rec.intentions,
    interests,
    hobbies: rec.hobbies,
    favouriteMusic: allowMedia ? rec.favouriteMusic : null,
    favouriteMovies: allowMedia ? rec.favouriteMovies : null,
    instagramUsername: allowIg ? rec.instagramUsername : null,
    preferredStudyTimings: rec.preferredStudyTimings,
    preferredStudyLocationId: rec.preferredStudyLocationId,
    preferredStudyLocationName: loc?.name ?? null,
    preferredStudyStyle: rec.preferredStudyStyle,
    availabilityNote: allowAvail ? rec.availabilityNote : null,
    availabilitySlots: allowAvail ? rec.availabilitySlots : [],
    onboardingCompleted: rec.onboardingCompleted,
    emailVerified: rec.emailVerified,
    accountStatus: rec.accountStatus,
    lastActiveAt: rec.lastActiveAt,
    createdAt: rec.createdAt,
    preferences: prefs,
  };
}

function isBlockedBetween(
  state: LocalDatabaseState,
  u1: string,
  u2: string
): boolean {
  return state.blocks.some(
    (b) =>
      (b.blockerId === u1 && b.blockedId === u2) ||
      (b.blockerId === u2 && b.blockedId === u1)
  );
}

function areConnected(
  state: LocalDatabaseState,
  u1: string,
  u2: string
): Connection | undefined {
  const [a, b] = u1 < u2 ? [u1, u2] : [u2, u1];
  return state.connections.find((c) => c.userAId === a && c.userBId === b);
}

function addNotification(
  state: LocalDatabaseState,
  input: Omit<AppNotification, "id" | "isRead" | "readAt" | "createdAt">
) {
  state.notifications.unshift({
    id: crypto.randomUUID(),
    ...input,
    isRead: false,
    readAt: null,
    createdAt: new Date().toISOString(),
  });
}

export async function localSetSessionCookie(userId: string): Promise<void> {
  const cookieStore = await cookies();
  const token = signToken(userId);
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function localClearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function localGetSessionActor(): Promise<SessionActor | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;
  const userId = verifySignedToken(raw);
  if (!userId) return null;

  const state = readState();
  const authUser = state.authUsers.find((u) => u.id === userId);
  if (!authUser) return null;

  const profileRec = state.profiles.find((p) => p.id === userId) ?? null;
  const adminEntry = state.adminRoles.find((a) => a.userId === userId);

  // Auto-restore expired suspension if applicable
  if (
    profileRec?.accountStatus === "suspended" &&
    profileRec.suspendedUntil &&
    new Date(profileRec.suspendedUntil).getTime() <= Date.now()
  ) {
    profileRec.accountStatus = "active";
    profileRec.suspendedUntil = null;
    writeState(state);
  }

  return {
    userId: authUser.id,
    email: authUser.email,
    emailVerified: authUser.emailVerified,
    isAdmin: Boolean(adminEntry),
    adminRole: adminEntry?.role ?? null,
    profile: profileRec ? hydrateProfile(state, profileRec, true) : null,
  };
}

export const localRepo = {
  async getCampusMetadata(): Promise<CampusMetadata> {
    const state = readState();
    return {
      college: state.college,
      branches: state.branches.filter((b) => b.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
      academicYears: state.academicYears.filter((y) => y.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
      locations: state.locations.filter((l) => l.isActive),
      sessionTypes: state.sessionTypes.filter((s) => s.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
      interests: state.interests.filter((i) => i.isActive),
      announcements: state.announcements.filter((a) => a.isActive),
    };
  },

  async signUp(input: {
    fullName: string;
    email: string;
    password: string;
  }): Promise<ActionResult<{ userId: string; verificationToken: string }>> {
    const state = readState();
    const normalizedEmail = normalizeInstitutionalEmail(input.email);

    if (!isAllowedInstitutionalEmail(normalizedEmail)) {
      return {
        ok: false,
        error: "Only NIT Jalandhar institutional emails (@nitj.ac.in) are eligible.",
      };
    }

    if (state.authUsers.some((u) => u.email === normalizedEmail)) {
      return {
        ok: false,
        error: "An account with this institutional email already exists.",
      };
    }

    const userId = crypto.randomUUID();
    const verificationToken = crypto.randomBytes(24).toString("hex");
    const nowIso = new Date().toISOString();

    state.authUsers.push({
      id: userId,
      email: normalizedEmail,
      passwordHash: hashPassword(input.password),
      emailVerified: false,
      verificationToken,
      resetToken: null,
      createdAt: nowIso,
    });

    state.profiles.push({
      id: userId,
      collegeId: state.college.id,
      fullName: input.fullName.trim(),
      avatarUrl: null,
      branchId: null,
      academicYearId: null,
      bio: "",
      intentions: ["study_partner"],
      interestIds: [],
      hobbies: [],
      favouriteMusic: null,
      favouriteMovies: null,
      instagramUsername: null,
      preferredStudyTimings: [],
      preferredStudyLocationId: null,
      preferredStudyStyle: null,
      availabilityNote: null,
      availabilitySlots: [],
      onboardingCompleted: false,
      emailVerified: false,
      accountStatus: "active",
      suspendedUntil: null,
      deletionReason: null,
      lastActiveAt: nowIso,
      createdAt: nowIso,
    });

    state.preferences.push({
      userId,
      discoverable: true,
      showAvailability: true,
      showInstagram: false,
      showStudySessions: true,
      showMusicMovies: true,
      studyRouletteOptIn: false,
      rouletteWindow: "today_evening",
      rouletteSessionType: "casual_study_and_conversation",
      rouletteDurationMinutes: 60,
      rouletteGroupPreference: "individual",
      rouletteSubject: null,
      preferredBranchIds: [],
      preferredYearIds: [],
      preferredIntentions: [],
    });

    writeState(state);
    await localSetSessionCookie(userId);
    return { ok: true, data: { userId, verificationToken } };
  },

  async verifyEmail(token: string): Promise<ActionResult> {
    const state = readState();
    const user = state.authUsers.find((u) => u.verificationToken === token);
    if (!user) {
      return { ok: false, error: "Invalid or expired verification link." };
    }
    user.emailVerified = true;
    user.verificationToken = null;
    const profile = state.profiles.find((p) => p.id === user.id);
    if (profile) profile.emailVerified = true;
    writeState(state);
    await localSetSessionCookie(user.id);
    return { ok: true };
  },

  async resendVerification(userId: string): Promise<ActionResult<{ verificationToken: string }>> {
    const state = readState();
    const user = state.authUsers.find((u) => u.id === userId);
    if (!user) return { ok: false, error: "Account not found." };
    if (user.emailVerified) return { ok: false, error: "Email is already verified." };
    user.verificationToken = crypto.randomBytes(24).toString("hex");
    writeState(state);
    return { ok: true, data: { verificationToken: user.verificationToken } };
  },

  async signIn(input: { email: string; password: string }): Promise<ActionResult<SessionActor>> {
    const state = readState();
    const email = normalizeInstitutionalEmail(input.email);
    const user = state.authUsers.find((u) => u.email === email);
    if (!user || !verifyPassword(input.password, user.passwordHash)) {
      return { ok: false, error: "Invalid email or password." };
    }

    const profile = state.profiles.find((p) => p.id === user.id);
    if (profile?.accountStatus === "banned") {
      return {
        ok: false,
        error: "This account has been suspended permanently for community guideline violations.",
      };
    }
    if (
      profile?.accountStatus === "suspended" &&
      profile.suspendedUntil &&
      new Date(profile.suspendedUntil).getTime() > Date.now()
    ) {
      return {
        ok: false,
        error: `This account is temporarily suspended until ${new Date(profile.suspendedUntil).toLocaleDateString()}.`,
      };
    }

    if (profile && profile.accountStatus === "deactivated") {
      profile.accountStatus = "active";
    }
    if (profile) profile.lastActiveAt = new Date().toISOString();
    writeState(state);

    await localSetSessionCookie(user.id);
    const actor = await localGetSessionActor();
    return { ok: true, data: actor! };
  },

  async requestPasswordReset(email: string): Promise<ActionResult<{ resetToken?: string }>> {
    const state = readState();
    const normalized = normalizeInstitutionalEmail(email);
    const user = state.authUsers.find((u) => u.email === normalized);
    if (!user) {
      return { ok: true }; // Do not enumerate accounts
    }
    const resetToken = crypto.randomBytes(24).toString("hex");
    user.resetToken = resetToken;
    writeState(state);
    return { ok: true, data: { resetToken } };
  },

  async resetPassword(token: string, newPassword: string): Promise<ActionResult> {
    const state = readState();
    const user = state.authUsers.find((u) => u.resetToken === token);
    if (!user) {
      return { ok: false, error: "Invalid or expired password reset token." };
    }
    user.passwordHash = hashPassword(newPassword);
    user.resetToken = null;
    writeState(state);
    return { ok: true };
  },

  async uploadAvatar(
    userId: string,
    fileBuffer: Buffer,
    mimeType: string,
    originalName: string
  ): Promise<ActionResult<{ avatarUrl: string }>> {
    const check = validateAvatarFile(mimeType, fileBuffer.byteLength);
    if (!check.valid) {
      return { ok: false, error: check.error };
    }
    const ext =
      mimeType === "image/png"
        ? "png"
        : mimeType === "image/webp"
          ? "webp"
          : "jpg";
    const safeName = `${userId}-${Date.now()}.${ext}`;
    const uploadsDir = path.join(getStoreDir(), "avatars");
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(uploadsDir, safeName), fileBuffer);
    void originalName;
    return {
      ok: true,
      data: { avatarUrl: `/api/uploads/avatars/${safeName}` },
    };
  },

  async completeOnboarding(
    userId: string,
    payload: {
      fullName: string;
      avatarUrl: string;
      branchId: string;
      academicYearId: string;
      bio: string;
      interestIds: string[];
      intentions: ConnectionIntention[];
      instagramUsername?: string;
      hobbies?: string[];
      favouriteMusic?: string;
      favouriteMovies?: string;
      preferredStudyTimings?: string[];
      preferredStudyLocationId?: string;
      preferredStudyStyle?: StudyStyle | null;
      availabilityNote?: string;
      availabilitySlots?: { day: string; window: string }[];
    }
  ): Promise<ActionResult<PublicProfile>> {
    const state = readState();
    const profile = state.profiles.find((p) => p.id === userId);
    if (!profile) return { ok: false, error: "Profile not found." };

    profile.fullName = payload.fullName.trim();
    profile.avatarUrl = payload.avatarUrl;
    profile.branchId = payload.branchId;
    profile.academicYearId = payload.academicYearId;
    profile.bio = payload.bio.trim();
    profile.interestIds = payload.interestIds;
    profile.intentions = payload.intentions;
    profile.instagramUsername = payload.instagramUsername?.trim() || null;
    profile.hobbies = payload.hobbies ?? [];
    profile.favouriteMusic = payload.favouriteMusic?.trim() || null;
    profile.favouriteMovies = payload.favouriteMovies?.trim() || null;
    profile.preferredStudyTimings = payload.preferredStudyTimings ?? [];
    profile.preferredStudyLocationId = payload.preferredStudyLocationId || null;
    profile.preferredStudyStyle = payload.preferredStudyStyle ?? null;
    profile.availabilityNote = payload.availabilityNote?.trim() || null;
    profile.availabilitySlots = payload.availabilitySlots ?? [];
    profile.onboardingCompleted = true;
    profile.lastActiveAt = new Date().toISOString();

    writeState(state);
    return { ok: true, data: hydrateProfile(state, profile, true) };
  },

  async updateProfile(
    userId: string,
    payload: Partial<LocalProfileRecord> & { interestIds?: string[] }
  ): Promise<ActionResult<PublicProfile>> {
    const state = readState();
    const profile = state.profiles.find((p) => p.id === userId);
    if (!profile) return { ok: false, error: "Profile not found." };

    if (payload.fullName !== undefined) profile.fullName = payload.fullName.trim();
    if (payload.avatarUrl !== undefined) profile.avatarUrl = payload.avatarUrl;
    if (payload.branchId !== undefined) profile.branchId = payload.branchId;
    if (payload.academicYearId !== undefined) profile.academicYearId = payload.academicYearId;
    if (payload.bio !== undefined) profile.bio = payload.bio.trim();
    if (payload.intentions !== undefined) profile.intentions = payload.intentions;
    if (payload.interestIds !== undefined) profile.interestIds = payload.interestIds;
    if (payload.hobbies !== undefined) profile.hobbies = payload.hobbies;
    if (payload.favouriteMusic !== undefined) profile.favouriteMusic = payload.favouriteMusic || null;
    if (payload.favouriteMovies !== undefined) profile.favouriteMovies = payload.favouriteMovies || null;
    if (payload.instagramUsername !== undefined) profile.instagramUsername = payload.instagramUsername || null;
    if (payload.preferredStudyTimings !== undefined) profile.preferredStudyTimings = payload.preferredStudyTimings;
    if (payload.preferredStudyLocationId !== undefined) profile.preferredStudyLocationId = payload.preferredStudyLocationId || null;
    if (payload.preferredStudyStyle !== undefined) profile.preferredStudyStyle = payload.preferredStudyStyle ?? null;
    if (payload.availabilityNote !== undefined) profile.availabilityNote = payload.availabilityNote || null;
    if (payload.availabilitySlots !== undefined) profile.availabilitySlots = payload.availabilitySlots;
    profile.lastActiveAt = new Date().toISOString();

    writeState(state);
    return { ok: true, data: hydrateProfile(state, profile, true) };
  },

  async updatePreferences(
    userId: string,
    updates: Partial<UserPreferences>
  ): Promise<ActionResult<UserPreferences>> {
    const state = readState();
    let prefs = state.preferences.find((p) => p.userId === userId);
    if (!prefs) {
      prefs = {
        userId,
        discoverable: true,
        showAvailability: true,
        showInstagram: false,
        showStudySessions: true,
        showMusicMovies: true,
        studyRouletteOptIn: false,
        rouletteWindow: "today_evening",
        rouletteSessionType: "casual_study_and_conversation",
        rouletteDurationMinutes: 60,
        rouletteGroupPreference: "individual",
        rouletteSubject: null,
        preferredBranchIds: [],
        preferredYearIds: [],
        preferredIntentions: [],
      };
      state.preferences.push(prefs);
    }
    Object.assign(prefs, updates, { userId });
    writeState(state);
    return { ok: true, data: prefs };
  },

  async getPublicProfileById(
    viewerId: string,
    targetUserId: string
  ): Promise<ActionResult<{
    profile: PublicProfile;
    connectionStatus: DiscoveryCandidate["connectionStatus"];
    pendingRequestId?: string;
    conversationId?: string;
    compatibility?: ReturnType<typeof calculateCompatibility>;
  }>> {
    const state = readState();
    const targetRec = state.profiles.find((p) => p.id === targetUserId);
    if (!targetRec) return { ok: false, error: "Profile not found." };

    const viewerIsAdmin = state.adminRoles.some((a) => a.userId === viewerId);
    if (
      viewerId !== targetUserId &&
      !viewerIsAdmin &&
      (targetRec.accountStatus !== "active" ||
        !targetRec.onboardingCompleted ||
        isBlockedBetween(state, viewerId, targetUserId))
    ) {
      return { ok: false, error: "Profile is not available." };
    }

    const profile = hydrateProfile(
      state,
      targetRec,
      viewerId === targetUserId || viewerIsAdmin
    );
    const viewerRec = state.profiles.find((p) => p.id === viewerId);
    const viewerHydrated = viewerRec ? hydrateProfile(state, viewerRec, true) : null;

    const conn = areConnected(state, viewerId, targetUserId);
    let connectionStatus: DiscoveryCandidate["connectionStatus"] = "none";
    let pendingRequestId: string | undefined;
    let conversationId: string | undefined;

    if (conn) {
      connectionStatus = "connected";
      conversationId = state.conversations.find((c) => c.connectionId === conn.id)?.id;
    } else {
      const pending = state.connectionRequests.find(
        (r) =>
          r.status === "pending" &&
          ((r.senderId === viewerId && r.receiverId === targetUserId) ||
            (r.senderId === targetUserId && r.receiverId === viewerId))
      );
      if (pending) {
        pendingRequestId = pending.id;
        connectionStatus =
          pending.senderId === viewerId
            ? "outgoing_pending"
            : "incoming_pending";
      }
    }

    return {
      ok: true,
      data: {
        profile,
        connectionStatus,
        pendingRequestId,
        conversationId,
        compatibility:
          viewerHydrated && viewerId !== targetUserId
            ? calculateCompatibility(viewerHydrated, profile)
            : undefined,
      },
    };
  },

  async getDiscoveryFeed(
    viewerId: string,
    filters: DiscoveryFilters
  ): Promise<{ candidates: DiscoveryCandidate[]; total: number; page: number; pageSize: number }> {
    const state = readState();
    const viewerRec = state.profiles.find((p) => p.id === viewerId);
    if (!viewerRec) return { candidates: [], total: 0, page: 1, pageSize: 12 };
    const viewer = hydrateProfile(state, viewerRec, true);

    const skippedIds = new Set(
      state.skips.filter((s) => s.userId === viewerId).map((s) => s.skippedUserId)
    );

    const candidates: DiscoveryCandidate[] = [];

    for (const rec of state.profiles) {
      if (rec.id === viewerId) continue;
      if (rec.accountStatus !== "active" || !rec.onboardingCompleted || !rec.emailVerified) continue;
      if (isBlockedBetween(state, viewerId, rec.id)) continue;

      const prefs = state.preferences.find((p) => p.userId === rec.id);
      if (prefs && !prefs.discoverable) continue;
      if (skippedIds.has(rec.id)) continue;

      // Avoid showing users already connected or already acted upon with a pending/declined request
      if (areConnected(state, viewerId, rec.id)) continue;
      const existingReq = state.connectionRequests.find(
        (r) =>
          (r.senderId === viewerId && r.receiverId === rec.id) ||
          (r.senderId === rec.id && r.receiverId === viewerId)
      );
      if (existingReq && (existingReq.status === "pending" || existingReq.status === "declined")) {
        continue;
      }

      const candidate = hydrateProfile(state, rec, false);

      if (filters.branchId && candidate.branchId !== filters.branchId) continue;
      if (filters.academicYearId && candidate.academicYearId !== filters.academicYearId) continue;
      if (filters.studyStyle && candidate.preferredStudyStyle !== filters.studyStyle) continue;
      if (filters.intention && !candidate.intentions.includes(filters.intention)) continue;
      if (
        filters.interestId &&
        !candidate.interests.some((i) => i.id === filters.interestId)
      ) {
        continue;
      }
      if (
        filters.availabilityOnly &&
        (!candidate.availabilityNote && candidate.preferredStudyTimings.length === 0)
      ) {
        continue;
      }
      if (filters.search) {
        const q = filters.search.toLowerCase();
        const hay = [
          candidate.fullName,
          candidate.branchName ?? "",
          candidate.branchCode ?? "",
          candidate.bio,
          ...candidate.interests.map((i) => i.name),
          ...candidate.hobbies,
        ]
          .join(" ")
          .toLowerCase();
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
    if (viewerId === targetUserId) return { ok: false, error: "Invalid profile." };
    const state = readState();
    const exists = state.skips.some(
      (s) => s.userId === viewerId && s.skippedUserId === targetUserId
    );
    if (!exists) {
      state.skips.push({
        userId: viewerId,
        skippedUserId: targetUserId,
        createdAt: new Date().toISOString(),
      });
      writeState(state);
    }
    return { ok: true };
  },

  async sendConnectionRequest(
    senderId: string,
    receiverId: string,
    introNote?: string
  ): Promise<ActionResult<ConnectionRequest>> {
    const rl = checkRateLimit(`conn_req:${senderId}`, 25, 60 * 60 * 1000);
    if (!rl.allowed) {
      return {
        ok: false,
        error: `Too many requests. Please try again in ${rl.retryAfterSeconds}s.`,
      };
    }

    const state = readState();
    const receiver = state.profiles.find((p) => p.id === receiverId);
    if (!receiver || receiver.accountStatus !== "active") {
      return { ok: false, error: "Recipient profile is not available." };
    }

    const guard = canCreateConnectionRequest({
      senderId,
      receiverId,
      isBlocked: isBlockedBetween(state, senderId, receiverId),
      alreadyConnected: Boolean(areConnected(state, senderId, receiverId)),
      existingRequests: state.connectionRequests,
    });
    if (!guard.ok) return { ok: false, error: guard.error };

    const sender = state.profiles.find((p) => p.id === senderId);
    const nowIso = new Date().toISOString();

    // Update or create request record
    const existingPair = state.connectionRequests.find(
      (r) => r.senderId === senderId && r.receiverId === receiverId
    );

    let req: ConnectionRequest;
    if (existingPair) {
      existingPair.status = "pending";
      existingPair.introNote = introNote?.trim() || null;
      existingPair.respondedAt = null;
      existingPair.updatedAt = nowIso;
      req = existingPair;
    } else {
      req = {
        id: crypto.randomUUID(),
        senderId,
        receiverId,
        status: "pending",
        introNote: introNote?.trim() || null,
        respondedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      state.connectionRequests.unshift(req);
    }

    addNotification(state, {
      userId: receiverId,
      type: "connection_request",
      title: "New connection request",
      body: `${sender?.fullName ?? "A student"} sent you a connection request.`,
      linkUrl: "/matches",
      actorId: senderId,
      entityType: "connection_request",
      entityId: req.id,
    });

    writeState(state);
    return { ok: true, data: req };
  },

  async respondToConnectionRequest(
    actorId: string,
    requestId: string,
    nextStatus: "accepted" | "declined" | "cancelled"
  ): Promise<ActionResult<{ conversationId?: string }>> {
    const state = readState();
    const req = state.connectionRequests.find((r) => r.id === requestId);
    if (!req) return { ok: false, error: "Connection request not found." };

    const guard = validateConnectionRequestTransition({
      request: req,
      actorId,
      nextStatus,
      isBlocked: isBlockedBetween(state, req.senderId, req.receiverId),
    });
    if (!guard.ok) return { ok: false, error: guard.error };

    const nowIso = new Date().toISOString();
    req.status = nextStatus;
    req.respondedAt = nowIso;
    req.updatedAt = nowIso;

    let conversationId: string | undefined;
    if (nextStatus === "accepted") {
      const [userAId, userBId] =
        req.senderId < req.receiverId
          ? [req.senderId, req.receiverId]
          : [req.receiverId, req.senderId];

      let conn = areConnected(state, userAId, userBId);
      if (!conn) {
        conn = {
          id: crypto.randomUUID(),
          userAId,
          userBId,
          requestId: req.id,
          createdAt: nowIso,
        };
        state.connections.push(conn);
      }

      let conv = state.conversations.find((c) => c.connectionId === conn.id);
      if (!conv) {
        conv = {
          id: crypto.randomUUID(),
          connectionId: conn.id,
          lastMessageAt: null,
          createdAt: nowIso,
          participants: [
            { userId: userAId, lastReadAt: null },
            { userId: userBId, lastReadAt: null },
          ],
        };
        state.conversations.push(conv);
      }
      conversationId = conv.id;

      const receiverProfile = state.profiles.find((p) => p.id === req.receiverId);
      addNotification(state, {
        userId: req.senderId,
        type: "connection_accepted",
        title: "Connection accepted",
        body: `${receiverProfile?.fullName ?? "A student"} accepted your connection request. Say hello!`,
        linkUrl: `/messages/${conv.id}`,
        actorId: req.receiverId,
        entityType: "conversation",
        entityId: conv.id,
      });
    }

    writeState(state);
    return { ok: true, data: { conversationId } };
  },

  async getMatchesOverview(userId: string): Promise<{
    incoming: ConnectionRequest[];
    outgoing: ConnectionRequest[];
    accepted: Connection[];
    history: ConnectionRequest[];
  }> {
    const state = readState();
    const hydrateReq = (r: ConnectionRequest): ConnectionRequest => {
      const senderRec = state.profiles.find((p) => p.id === r.senderId);
      const receiverRec = state.profiles.find((p) => p.id === r.receiverId);
      return {
        ...r,
        sender: senderRec ? hydrateProfile(state, senderRec, false) : undefined,
        receiver: receiverRec ? hydrateProfile(state, receiverRec, false) : undefined,
      };
    };

    const incoming = state.connectionRequests
      .filter(
        (r) =>
          r.receiverId === userId &&
          r.status === "pending" &&
          !isBlockedBetween(state, userId, r.senderId)
      )
      .map(hydrateReq);

    const outgoing = state.connectionRequests
      .filter(
        (r) =>
          r.senderId === userId &&
          r.status === "pending" &&
          !isBlockedBetween(state, userId, r.receiverId)
      )
      .map(hydrateReq);

    const history = state.connectionRequests
      .filter(
        (r) =>
          (r.senderId === userId || r.receiverId === userId) &&
          (r.status === "declined" || r.status === "cancelled")
      )
      .map(hydrateReq);

    const accepted = state.connections
      .filter((c) => {
        if (c.userAId !== userId && c.userBId !== userId) return false;
        const peerId = c.userAId === userId ? c.userBId : c.userAId;
        return !isBlockedBetween(state, userId, peerId);
      })
      .map((c) => {
        const peerId = c.userAId === userId ? c.userBId : c.userAId;
        const peerRec = state.profiles.find((p) => p.id === peerId);
        const conv = state.conversations.find((cv) => cv.connectionId === c.id);
        return {
          ...c,
          peer: peerRec ? hydrateProfile(state, peerRec, false) : undefined,
          conversationId: conv?.id,
        };
      });

    return { incoming, outgoing, accepted, history };
  },

  async removeConnection(userId: string, connectionId: string): Promise<ActionResult> {
    const state = readState();
    const idx = state.connections.findIndex(
      (c) => c.id === connectionId && (c.userAId === userId || c.userBId === userId)
    );
    if (idx === -1) return { ok: false, error: "Connection not found." };
    const [removed] = state.connections.splice(idx, 1);
    state.conversations = state.conversations.filter((cv) => cv.connectionId !== removed.id);
    writeState(state);
    return { ok: true };
  },

  async listStudySessions(
    viewerId: string,
    filters: SessionFilters
  ): Promise<StudySession[]> {
    const state = readState();
    const now = Date.now();

    return state.studySessions
      .filter((s) => {
        if (s.status !== "upcoming") return false;
        if (new Date(s.startsAt).getTime() <= now - 30 * 60 * 1000) return false;
        if (isBlockedBetween(state, viewerId, s.hostId)) return false;
        if (filters.date && s.sessionDate !== filters.date) return false;
        if (filters.locationId && s.locationId !== filters.locationId) return false;
        if (filters.sessionType && s.sessionType !== filters.sessionType) return false;
        if (filters.onlyMine) {
          const isMember =
            s.hostId === viewerId ||
            s.participants.some(
              (p) =>
                p.userId === viewerId &&
                (p.status === "confirmed" || p.status === "pending")
            );
          if (!isMember) return false;
        }
        if (filters.search) {
          const q = filters.search.toLowerCase();
          const hay = `${s.title} ${s.description} ${s.subjectTag ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
      .map((s) => {
        const hostRec = state.profiles.find((p) => p.id === s.hostId);
        const loc = state.locations.find((l) => l.id === s.locationId);
        const confirmedCount = s.participants.filter((p) => p.status === "confirmed").length;
        const pendingCount = s.participants.filter((p) => p.status === "pending").length;
        const viewerPart = s.participants.find((p) => p.userId === viewerId);

        return {
          id: s.id,
          collegeId: s.collegeId,
          hostId: s.hostId,
          host: hostRec ? hydrateProfile(state, hostRec, false) : undefined,
          title: s.title,
          description: s.description,
          sessionDate: s.sessionDate,
          startTime: s.startTime,
          startsAt: s.startsAt,
          durationMinutes: s.durationMinutes,
          locationId: s.locationId,
          locationName: loc?.name ?? "Campus Space",
          sessionType: s.sessionType,
          maxParticipants: s.maxParticipants,
          confirmedCount,
          pendingCount,
          subjectTag: s.subjectTag,
          approvalRequired: s.approvalRequired,
          status: s.status,
          viewerStatus: viewerPart?.status ?? null,
          createdAt: s.createdAt,
        };
      });
  },

  async getStudySessionDetail(
    viewerId: string,
    sessionId: string
  ): Promise<ActionResult<StudySession>> {
    const state = readState();
    const s = state.studySessions.find((item) => item.id === sessionId);
    if (!s) return { ok: false, error: "Study session not found." };
    if (isBlockedBetween(state, viewerId, s.hostId)) {
      return { ok: false, error: "This study session is unavailable." };
    }

    const hostRec = state.profiles.find((p) => p.id === s.hostId);
    const loc = state.locations.find((l) => l.id === s.locationId);
    const confirmedCount = s.participants.filter((p) => p.status === "confirmed").length;
    const viewerPart = s.participants.find((p) => p.userId === viewerId);

    const visibleParticipants = s.participants
      .filter((p) => {
        if (s.hostId === viewerId) return p.status === "confirmed" || p.status === "pending";
        if (p.status !== "confirmed") return false;
        const prefs = state.preferences.find((pr) => pr.userId === p.userId);
        if (prefs && !prefs.showStudySessions && p.userId !== viewerId) return false;
        return !isBlockedBetween(state, viewerId, p.userId);
      })
      .map((p) => {
        const rec = state.profiles.find((pr) => pr.id === p.userId)!;
        return {
          userId: p.userId,
          status: p.status,
          joinedAt: p.joinedAt,
          profile: hydrateProfile(state, rec, false),
        };
      });

    return {
      ok: true,
      data: {
        id: s.id,
        collegeId: s.collegeId,
        hostId: s.hostId,
        host: hostRec ? hydrateProfile(state, hostRec, false) : undefined,
        title: s.title,
        description: s.description,
        sessionDate: s.sessionDate,
        startTime: s.startTime,
        startsAt: s.startsAt,
        durationMinutes: s.durationMinutes,
        locationId: s.locationId,
        locationName: loc?.name ?? "Campus Space",
        sessionType: s.sessionType,
        maxParticipants: s.maxParticipants,
        confirmedCount,
        subjectTag: s.subjectTag,
        approvalRequired: s.approvalRequired,
        status: s.status,
        viewerStatus: viewerPart?.status ?? null,
        participants: visibleParticipants,
        createdAt: s.createdAt,
      },
    };
  },

  async createStudySession(
    hostId: string,
    input: {
      title: string;
      description: string;
      sessionDate: string;
      startTime: string;
      durationMinutes: number;
      locationId: string;
      sessionType: StudyStyle;
      maxParticipants: number;
      subjectTag?: string;
      approvalRequired: boolean;
    }
  ): Promise<ActionResult<StudySession>> {
    const timeCheck = validateStudySessionTime(input.sessionDate, input.startTime);
    if (!timeCheck.ok) return { ok: false, error: timeCheck.error };

    const state = readState();
    const location = state.locations.find(
      (l) => l.id === input.locationId && l.isActive
    );
    if (!location) {
      return { ok: false, error: "Please select an approved campus location." };
    }

    const nowIso = new Date().toISOString();
    const session: LocalStudySessionRecord = {
      id: crypto.randomUUID(),
      collegeId: state.college.id,
      hostId,
      title: input.title.trim(),
      description: input.description.trim(),
      sessionDate: input.sessionDate,
      startTime: input.startTime,
      startsAt: timeCheck.data!.startsAtIso,
      durationMinutes: input.durationMinutes,
      locationId: input.locationId,
      sessionType: input.sessionType,
      maxParticipants: input.maxParticipants,
      subjectTag: input.subjectTag?.trim() || null,
      approvalRequired: input.approvalRequired,
      status: "upcoming",
      createdAt: nowIso,
      participants: [{ userId: hostId, status: "confirmed", joinedAt: nowIso }],
    };

    state.studySessions.unshift(session);
    writeState(state);
    const detail = await this.getStudySessionDetail(hostId, session.id);
    return { ok: true, data: detail.data! };
  },

  async updateStudySession(
    hostId: string,
    sessionId: string,
    input: {
      title: string;
      description: string;
      sessionDate: string;
      startTime: string;
      durationMinutes: number;
      locationId: string;
      sessionType: StudyStyle;
      maxParticipants: number;
      subjectTag?: string;
      approvalRequired: boolean;
    }
  ): Promise<ActionResult<StudySession>> {
    const state = readState();
    const s = state.studySessions.find((item) => item.id === sessionId);
    if (!s) return { ok: false, error: "Study session not found." };
    if (s.hostId !== hostId) return { ok: false, error: "Only the host can edit this session." };
    if (s.status !== "upcoming") return { ok: false, error: "Closed sessions cannot be edited." };

    const timeCheck = validateStudySessionTime(input.sessionDate, input.startTime);
    if (!timeCheck.ok) return { ok: false, error: timeCheck.error };

    const confirmedCount = s.participants.filter((p) => p.status === "confirmed").length;
    if (input.maxParticipants < confirmedCount) {
      return {
        ok: false,
        error: `Max participants cannot be lower than current confirmed attendees (${confirmedCount}).`,
      };
    }

    s.title = input.title.trim();
    s.description = input.description.trim();
    s.sessionDate = input.sessionDate;
    s.startTime = input.startTime;
    s.startsAt = timeCheck.data!.startsAtIso;
    s.durationMinutes = input.durationMinutes;
    s.locationId = input.locationId;
    s.sessionType = input.sessionType;
    s.maxParticipants = input.maxParticipants;
    s.subjectTag = input.subjectTag?.trim() || null;
    s.approvalRequired = input.approvalRequired;

    for (const p of s.participants) {
      if (p.userId !== hostId && p.status === "confirmed") {
        addNotification(state, {
          userId: p.userId,
          type: "session_updated",
          title: "Study session updated",
          body: `"${s.title}" was updated by the host.`,
          linkUrl: `/study-sessions/${s.id}`,
          actorId: hostId,
          entityType: "study_session",
          entityId: s.id,
        });
      }
    }

    writeState(state);
    return this.getStudySessionDetail(hostId, s.id);
  },

  async cancelStudySession(hostId: string, sessionId: string): Promise<ActionResult> {
    const state = readState();
    const s = state.studySessions.find((item) => item.id === sessionId);
    if (!s) return { ok: false, error: "Study session not found." };
    if (s.hostId !== hostId) return { ok: false, error: "Only the host can cancel this session." };

    s.status = "cancelled";
    for (const p of s.participants) {
      if (p.userId !== hostId && (p.status === "confirmed" || p.status === "pending")) {
        addNotification(state, {
          userId: p.userId,
          type: "session_cancelled",
          title: "Study session cancelled",
          body: `"${s.title}" has been cancelled by the host.`,
          linkUrl: "/study-sessions",
          actorId: hostId,
          entityType: "study_session",
          entityId: s.id,
        });
      }
    }

    writeState(state);
    return { ok: true };
  },

  async joinStudySession(
    userId: string,
    sessionId: string
  ): Promise<ActionResult<{ status: SessionParticipantStatus }>> {
    const state = readState();
    const s = state.studySessions.find((item) => item.id === sessionId);
    if (!s) return { ok: false, error: "Study session not found." };

    const confirmedCount = s.participants.filter((p) => p.status === "confirmed").length;
    const existing = s.participants.find((p) => p.userId === userId);

    const guard = canJoinStudySession({
      session: {
        hostId: s.hostId,
        status: s.status,
        startsAt: s.startsAt,
        maxParticipants: s.maxParticipants,
        confirmedCount,
      },
      userId,
      isBlockedWithHost: isBlockedBetween(state, userId, s.hostId),
      existingParticipantStatus: existing?.status ?? null,
    });
    if (!guard.ok) return { ok: false, error: guard.error };

    const nextStatus: SessionParticipantStatus = s.approvalRequired
      ? "pending"
      : "confirmed";

    if (existing) {
      existing.status = nextStatus;
      existing.joinedAt = new Date().toISOString();
    } else {
      s.participants.push({
        userId,
        status: nextStatus,
        joinedAt: new Date().toISOString(),
      });
    }

    const joiner = state.profiles.find((p) => p.id === userId);
    if (nextStatus === "pending") {
      addNotification(state, {
        userId: s.hostId,
        type: "session_join_request",
        title: "New study session join request",
        body: `${joiner?.fullName ?? "A student"} requested to join "${s.title}".`,
        linkUrl: `/study-sessions/${s.id}`,
        actorId: userId,
        entityType: "study_session",
        entityId: s.id,
      });
    } else {
      addNotification(state, {
        userId: s.hostId,
        type: "session_join_request",
        title: "New participant joined",
        body: `${joiner?.fullName ?? "A student"} joined "${s.title}".`,
        linkUrl: `/study-sessions/${s.id}`,
        actorId: userId,
        entityType: "study_session",
        entityId: s.id,
      });
    }

    writeState(state);
    return { ok: true, data: { status: nextStatus } };
  },

  async leaveStudySession(userId: string, sessionId: string): Promise<ActionResult> {
    const state = readState();
    const s = state.studySessions.find((item) => item.id === sessionId);
    if (!s) return { ok: false, error: "Study session not found." };
    if (s.hostId === userId) {
      return { ok: false, error: "Hosts cannot leave their own session; cancel it instead." };
    }
    const existing = s.participants.find((p) => p.userId === userId);
    if (!existing) return { ok: false, error: "You are not part of this session." };
    existing.status = "left";
    writeState(state);
    return { ok: true };
  },

  async manageSessionParticipant(
    hostId: string,
    sessionId: string,
    targetUserId: string,
    action: "approve" | "decline" | "remove"
  ): Promise<ActionResult> {
    const state = readState();
    const s = state.studySessions.find((item) => item.id === sessionId);
    if (!s) return { ok: false, error: "Study session not found." };
    if (s.hostId !== hostId) return { ok: false, error: "Only the host can manage participants." };

    const target = s.participants.find((p) => p.userId === targetUserId);
    if (!target) return { ok: false, error: "Participant not found." };

    const confirmedCount = s.participants.filter((p) => p.status === "confirmed").length;

    if (action === "approve") {
      const guard = canApproveSessionParticipant({
        session: {
          hostId: s.hostId,
          maxParticipants: s.maxParticipants,
          confirmedCount,
          status: s.status,
        },
        actorId: hostId,
        participantStatus: target.status,
      });
      if (!guard.ok) return { ok: false, error: guard.error };
      target.status = "confirmed";
      addNotification(state, {
        userId: targetUserId,
        type: "session_join_accepted",
        title: "Join request approved",
        body: `You are confirmed for "${s.title}".`,
        linkUrl: `/study-sessions/${s.id}`,
        actorId: hostId,
        entityType: "study_session",
        entityId: s.id,
      });
    } else if (action === "decline") {
      target.status = "declined";
      addNotification(state, {
        userId: targetUserId,
        type: "session_join_declined",
        title: "Join request declined",
        body: `Your request to join "${s.title}" was declined.`,
        linkUrl: "/study-sessions",
        actorId: hostId,
        entityType: "study_session",
        entityId: s.id,
      });
    } else {
      if (targetUserId === hostId) return { ok: false, error: "Cannot remove host." };
      target.status = "removed";
      addNotification(state, {
        userId: targetUserId,
        type: "session_join_declined",
        title: "Removed from study session",
        body: `You were removed from "${s.title}" by the host.`,
        linkUrl: "/study-sessions",
        actorId: hostId,
        entityType: "study_session",
        entityId: s.id,
      });
    }

    writeState(state);
    return { ok: true };
  },

  async findRouletteMatches(
    userId: string,
    criteria: RouletteCriteria
  ): Promise<{
    studentMatches: Array<{ profile: PublicProfile; score: number; matchReasons: string[]; connectionStatus: DiscoveryCandidate["connectionStatus"] }>;
    sessionMatches: Array<{ session: StudySession; score: number; matchReasons: string[] }>;
  }> {
    const state = readState();
    const viewerRec = state.profiles.find((p) => p.id === userId);
    if (!viewerRec) return { studentMatches: [], sessionMatches: [] };
    const viewer = hydrateProfile(state, viewerRec, true);

    const studentMatches: Array<{
      profile: PublicProfile;
      score: number;
      matchReasons: string[];
      connectionStatus: DiscoveryCandidate["connectionStatus"];
    }> = [];

    if (criteria.groupPreference !== "group") {
      for (const rec of state.profiles) {
        if (rec.id === userId) continue;
        if (rec.accountStatus !== "active" || !rec.onboardingCompleted) continue;
        if (isBlockedBetween(state, userId, rec.id)) continue;

        const prefs = state.preferences.find((p) => p.userId === rec.id);
        if (!prefs?.studyRouletteOptIn || !prefs.discoverable) continue;

        const candidate = hydrateProfile(state, rec, false);
        const { score, matchReasons } = scoreRouletteStudent(viewer, candidate, criteria);

        const conn = areConnected(state, userId, rec.id);
        const pending = state.connectionRequests.find(
          (r) =>
            r.status === "pending" &&
            ((r.senderId === userId && r.receiverId === rec.id) ||
              (r.senderId === rec.id && r.receiverId === userId))
        );
        const connectionStatus: DiscoveryCandidate["connectionStatus"] = conn
          ? "connected"
          : pending
            ? pending.senderId === userId
              ? "outgoing_pending"
              : "incoming_pending"
            : "none";

        studentMatches.push({
          profile: candidate,
          score,
          matchReasons,
          connectionStatus,
        });
      }
      studentMatches.sort((a, b) => b.score - a.score);
    }

    const sessions = await this.listStudySessions(userId, {});
    const sessionMatches = sessions
      .filter((s) => s.hostId !== userId && s.confirmedCount < s.maxParticipants)
      .map((session) => {
        const { score, matchReasons } = scoreRouletteSession(session, criteria);
        return { session, score, matchReasons };
      })
      .sort((a, b) => b.score - a.score);

    return {
      studentMatches: studentMatches.slice(0, 6),
      sessionMatches: sessionMatches.slice(0, 6),
    };
  },

  async listConversations(userId: string): Promise<ConversationSummary[]> {
    const state = readState();
    const summaries: ConversationSummary[] = [];

    for (const conv of state.conversations) {
      const part = conv.participants.find((p) => p.userId === userId);
      if (!part) continue;
      const conn = state.connections.find((c) => c.id === conv.connectionId);
      if (!conn) continue;

      const peerId = conn.userAId === userId ? conn.userBId : conn.userAId;
      if (isBlockedBetween(state, userId, peerId)) continue;

      const peerRec = state.profiles.find((p) => p.id === peerId);
      if (!peerRec) continue;

      const convMsgs = state.messages
        .filter((m) => m.conversationId === conv.id && !m.deletedAt)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      const lastMsg = convMsgs[0] ?? null;
      const unreadCount = convMsgs.filter(
        (m) =>
          m.senderId !== userId &&
          (!part.lastReadAt ||
            new Date(m.createdAt).getTime() > new Date(part.lastReadAt).getTime())
      ).length;

      summaries.push({
        id: conv.id,
        connectionId: conv.connectionId,
        peer: hydrateProfile(state, peerRec, false),
        lastMessageAt: lastMsg?.createdAt ?? conv.createdAt,
        lastMessagePreview: lastMsg?.body ?? null,
        unreadCount,
      });
    }

    summaries.sort(
      (a, b) =>
        new Date(b.lastMessageAt ?? 0).getTime() -
        new Date(a.lastMessageAt ?? 0).getTime()
    );
    return summaries;
  },

  async getConversationWithMessages(
    userId: string,
    conversationId: string
  ): Promise<ActionResult<{ conversation: ConversationSummary; messages: ChatMessage[] }>> {
    const state = readState();
    const conv = state.conversations.find((c) => c.id === conversationId);
    if (!conv) return { ok: false, error: "Conversation not found." };

    const viewerPart = conv.participants.find((p) => p.userId === userId);
    if (!viewerPart) {
      return { ok: false, error: "You are not authorized to access this conversation." };
    }

    const conn = state.connections.find((c) => c.id === conv.connectionId);
    if (!conn) {
      return { ok: false, error: "Active mutual connection is required to message." };
    }

    const peerId = conn.userAId === userId ? conn.userBId : conn.userAId;
    if (isBlockedBetween(state, userId, peerId)) {
      return { ok: false, error: "Messaging is blocked between these accounts." };
    }

    const peerRec = state.profiles.find((p) => p.id === peerId);
    if (!peerRec) {
      return { ok: false, error: "Participant account is no longer available." };
    }

    viewerPart.lastReadAt = new Date().toISOString();
    writeState(state);

    const messages = state.messages
      .filter((m) => m.conversationId === conv.id && !m.deletedAt)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    const lastMsg = messages[messages.length - 1] ?? null;
    return {
      ok: true,
      data: {
        conversation: {
          id: conv.id,
          connectionId: conv.connectionId,
          peer: hydrateProfile(state, peerRec, false),
          lastMessageAt: lastMsg?.createdAt ?? conv.createdAt,
          lastMessagePreview: lastMsg?.body ?? null,
          unreadCount: 0,
        },
        messages,
      },
    };
  },

  async sendMessage(
    userId: string,
    conversationId: string,
    body: string
  ): Promise<ActionResult<ChatMessage>> {
    const rl = checkRateLimit(`msg:${userId}`, 40, 60 * 1000);
    if (!rl.allowed) {
      return {
        ok: false,
        error: `You are sending messages too quickly. Wait ${rl.retryAfterSeconds}s.`,
      };
    }

    const state = readState();
    const conv = state.conversations.find((c) => c.id === conversationId);
    if (!conv) return { ok: false, error: "Conversation not found." };

    const viewerPart = conv.participants.find((p) => p.userId === userId);
    if (!viewerPart) {
      return { ok: false, error: "You are not a participant in this conversation." };
    }

    const conn = state.connections.find((c) => c.id === conv.connectionId);
    if (!conn) {
      return { ok: false, error: "You must have an accepted mutual connection to message." };
    }

    const peerId = conn.userAId === userId ? conn.userBId : conn.userAId;
    if (isBlockedBetween(state, userId, peerId)) {
      return { ok: false, error: "Cannot message a blocked user." };
    }

    const peerRec = state.profiles.find((p) => p.id === peerId);
    if (!peerRec || peerRec.accountStatus !== "active") {
      return { ok: false, error: "This account is no longer active." };
    }

    const nowIso = new Date().toISOString();
    const msg: ChatMessage = {
      id: crypto.randomUUID(),
      conversationId,
      senderId: userId,
      body: body.trim(),
      createdAt: nowIso,
      editedAt: null,
      deletedAt: null,
    };
    state.messages.push(msg);
    conv.lastMessageAt = nowIso;
    viewerPart.lastReadAt = nowIso;

    const senderRec = state.profiles.find((p) => p.id === userId);
    addNotification(state, {
      userId: peerId,
      type: "new_message",
      title: `New message from ${senderRec?.fullName ?? "a connection"}`,
      body: msg.body.slice(0, 90),
      linkUrl: `/messages/${conversationId}`,
      actorId: userId,
      entityType: "conversation",
      entityId: conversationId,
    });

    writeState(state);
    return { ok: true, data: msg };
  },

  async listNotifications(userId: string): Promise<AppNotification[]> {
    const state = readState();
    return state.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 60);
  },

  async markNotificationRead(userId: string, notificationId: string): Promise<ActionResult> {
    const state = readState();
    const n = state.notifications.find(
      (item) => item.id === notificationId && item.userId === userId
    );
    if (!n) return { ok: false, error: "Notification not found." };
    n.isRead = true;
    n.readAt = new Date().toISOString();
    writeState(state);
    return { ok: true };
  },

  async markAllNotificationsRead(userId: string): Promise<ActionResult> {
    const state = readState();
    const nowIso = new Date().toISOString();
    for (const n of state.notifications) {
      if (n.userId === userId && !n.isRead) {
        n.isRead = true;
        n.readAt = nowIso;
      }
    }
    writeState(state);
    return { ok: true };
  },

  async blockUser(
    blockerId: string,
    blockedId: string,
    reason?: string
  ): Promise<ActionResult> {
    if (blockerId === blockedId) return { ok: false, error: "Cannot block yourself." };
    const state = readState();
    const already = state.blocks.some(
      (b) => b.blockerId === blockerId && b.blockedId === blockedId
    );
    if (!already) {
      state.blocks.push({
        id: crypto.randomUUID(),
        blockerId,
        blockedId,
        reason: reason?.trim() || null,
        createdAt: new Date().toISOString(),
      });
    }
    // Cancel pending connection requests between them
    for (const r of state.connectionRequests) {
      if (
        r.status === "pending" &&
        ((r.senderId === blockerId && r.receiverId === blockedId) ||
          (r.senderId === blockedId && r.receiverId === blockerId))
      ) {
        r.status = "cancelled";
        r.updatedAt = new Date().toISOString();
      }
    }
    writeState(state);
    return { ok: true };
  },

  async unblockUser(blockerId: string, blockedId: string): Promise<ActionResult> {
    const state = readState();
    state.blocks = state.blocks.filter(
      (b) => !(b.blockerId === blockerId && b.blockedId === blockedId)
    );
    writeState(state);
    return { ok: true };
  },

  async listBlockedUsers(blockerId: string): Promise<UserBlock[]> {
    const state = readState();
    return state.blocks
      .filter((b) => b.blockerId === blockerId)
      .map((b) => {
        const rec = state.profiles.find((p) => p.id === b.blockedId);
        return {
          ...b,
          blockedProfile: rec ? hydrateProfile(state, rec, false) : undefined,
        };
      });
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
    if (reporterId === input.reportedUserId) {
      return { ok: false, error: "You cannot report your own account." };
    }
    const rl = checkRateLimit(`report:${reporterId}`, 10, 60 * 60 * 1000);
    if (!rl.allowed) {
      return { ok: false, error: "Report limit reached. Please wait before submitting another." };
    }

    const state = readState();
    const report: UserReport = {
      id: crypto.randomUUID(),
      reporterId,
      reportedUserId: input.reportedUserId,
      category: input.category,
      description: input.description.trim(),
      evidenceNotes: input.evidenceNotes?.trim() || null,
      contextType: input.contextType || null,
      contextId: input.contextId || null,
      status: "pending",
      moderationNotes: null,
      reviewedBy: null,
      reviewedAt: null,
      createdAt: new Date().toISOString(),
    };
    state.reports.unshift(report);
    writeState(state);
    return { ok: true, data: report };
  },

  async deactivateAccount(userId: string): Promise<ActionResult> {
    const state = readState();
    const profile = state.profiles.find((p) => p.id === userId);
    if (!profile) return { ok: false, error: "Account not found." };
    profile.accountStatus = "deactivated";
    writeState(state);
    await localClearSessionCookie();
    return { ok: true };
  },

  async requestAccountDeletion(userId: string, reason?: string): Promise<ActionResult> {
    const state = readState();
    const profile = state.profiles.find((p) => p.id === userId);
    if (!profile) return { ok: false, error: "Account not found." };
    profile.accountStatus = "deletion_requested";
    profile.deletionReason = reason?.trim() || null;
    const prefs = state.preferences.find((p) => p.userId === userId);
    if (prefs) prefs.discoverable = false;
    writeState(state);
    await localClearSessionCookie();
    return { ok: true };
  },

  // --------------------------------------------------------------------------
  // Admin Operations (Strict server-side authorization; NO private message read)
  // --------------------------------------------------------------------------
  async getAdminDashboardStats(adminId: string): Promise<ActionResult<AdminDashboardStats>> {
    const state = readState();
    if (!state.adminRoles.some((a) => a.userId === adminId)) {
      return { ok: false, error: "Administrator access required." };
    }
    return {
      ok: true,
      data: {
        totalUsers: state.profiles.length,
        verifiedUsers: state.profiles.filter((p) => p.emailVerified).length,
        activeUsers: state.profiles.filter((p) => p.accountStatus === "active").length,
        pendingReports: state.reports.filter(
          (r) => r.status === "pending" || r.status === "under_review"
        ).length,
        activeStudySessions: state.studySessions.filter((s) => s.status === "upcoming").length,
      },
    };
  },

  async adminSearchUsers(adminId: string, query: string): Promise<ActionResult<AdminUserSummary[]>> {
    const state = readState();
    if (!state.adminRoles.some((a) => a.userId === adminId)) {
      return { ok: false, error: "Administrator access required." };
    }
    const q = query.trim().toLowerCase();
    const users: AdminUserSummary[] = state.profiles
      .map((p) => {
        const auth = state.authUsers.find((u) => u.id === p.id);
        const br = state.branches.find((b) => b.id === p.branchId);
        const yr = state.academicYears.find((y) => y.id === p.academicYearId);
        const role = state.adminRoles.find((a) => a.userId === p.id)?.role ?? null;
        return {
          id: p.id,
          fullName: p.fullName,
          institutionalEmail: auth?.email ?? "",
          branchCode: br?.code ?? null,
          academicYearLabel: yr?.label ?? null,
          emailVerified: p.emailVerified,
          onboardingCompleted: p.onboardingCompleted,
          accountStatus: p.accountStatus,
          suspendedUntil: p.suspendedUntil,
          adminRole: role,
          createdAt: p.createdAt,
        };
      })
      .filter((u) => {
        if (!q) return true;
        return (
          u.fullName.toLowerCase().includes(q) ||
          u.institutionalEmail.toLowerCase().includes(q) ||
          (u.branchCode ?? "").toLowerCase().includes(q)
        );
      });
    return { ok: true, data: users };
  },

  async adminModerateUser(
    adminId: string,
    targetUserId: string,
    action: "warning" | "suspend" | "ban" | "restore",
    reason: string,
    suspendDays = 7
  ): Promise<ActionResult> {
    const state = readState();
    if (!state.adminRoles.some((a) => a.userId === adminId)) {
      return { ok: false, error: "Administrator access required." };
    }
    const target = state.profiles.find((p) => p.id === targetUserId);
    if (!target) return { ok: false, error: "Target user not found." };

    if (action === "suspend") {
      target.accountStatus = "suspended";
      target.suspendedUntil = new Date(
        Date.now() + suspendDays * 24 * 60 * 60 * 1000
      ).toISOString();
    } else if (action === "ban") {
      target.accountStatus = "banned";
      target.suspendedUntil = null;
    } else if (action === "restore") {
      target.accountStatus = "active";
      target.suspendedUntil = null;
    }

    addNotification(state, {
      userId: targetUserId,
      type: "moderation_update",
      title: `Account moderation notice (${action})`,
      body: reason,
      linkUrl: "/settings",
      actorId: adminId,
      entityType: "moderation",
      entityId: null,
    });

    state.moderationActions.unshift({
      id: crypto.randomUUID(),
      adminId,
      targetUserId,
      reportId: null,
      actionType: action,
      reason,
      metadata: { suspendDays: action === "suspend" ? suspendDays : undefined },
      createdAt: new Date().toISOString(),
    });

    writeState(state);
    return { ok: true };
  },

  async adminListReports(
    adminId: string,
    statusFilter?: ReportStatus
  ): Promise<ActionResult<UserReport[]>> {
    const state = readState();
    if (!state.adminRoles.some((a) => a.userId === adminId)) {
      return { ok: false, error: "Administrator access required." };
    }
    const reports = state.reports
      .filter((r) => !statusFilter || r.status === statusFilter)
      .map((r) => ({
        ...r,
        reporterName: state.profiles.find((p) => p.id === r.reporterId)?.fullName ?? "Student",
        reportedUserName: state.profiles.find((p) => p.id === r.reportedUserId)?.fullName ?? "Student",
      }));
    return { ok: true, data: reports };
  },

  async adminUpdateReport(
    adminId: string,
    reportId: string,
    status: ReportStatus,
    moderationNotes: string
  ): Promise<ActionResult> {
    const state = readState();
    if (!state.adminRoles.some((a) => a.userId === adminId)) {
      return { ok: false, error: "Administrator access required." };
    }
    const report = state.reports.find((r) => r.id === reportId);
    if (!report) return { ok: false, error: "Report not found." };

    report.status = status;
    report.moderationNotes = moderationNotes.trim() || null;
    report.reviewedBy = adminId;
    report.reviewedAt = new Date().toISOString();

    state.moderationActions.unshift({
      id: crypto.randomUUID(),
      adminId,
      targetUserId: report.reportedUserId,
      reportId: report.id,
      actionType: "report_status_change",
      reason: `Report marked as ${status}: ${moderationNotes}`,
      metadata: { status },
      createdAt: new Date().toISOString(),
    });

    writeState(state);
    return { ok: true };
  },

  async adminListSessions(adminId: string): Promise<ActionResult<StudySession[]>> {
    const state = readState();
    if (!state.adminRoles.some((a) => a.userId === adminId)) {
      return { ok: false, error: "Administrator access required." };
    }
    const data = state.studySessions.map((s) => ({
      id: s.id,
      collegeId: s.collegeId,
      hostId: s.hostId,
      host: (() => {
        const rec = state.profiles.find((p) => p.id === s.hostId);
        return rec ? hydrateProfile(state, rec, false) : undefined;
      })(),
      title: s.title,
      description: s.description,
      sessionDate: s.sessionDate,
      startTime: s.startTime,
      startsAt: s.startsAt,
      durationMinutes: s.durationMinutes,
      locationId: s.locationId,
      locationName: state.locations.find((l) => l.id === s.locationId)?.name ?? "Campus",
      sessionType: s.sessionType,
      maxParticipants: s.maxParticipants,
      confirmedCount: s.participants.filter((p) => p.status === "confirmed").length,
      subjectTag: s.subjectTag,
      approvalRequired: s.approvalRequired,
      status: s.status,
      createdAt: s.createdAt,
    }));
    return { ok: true, data };
  },

  async adminAddBranch(
    adminId: string,
    payload: { code: string; name: string; degreeType: string }
  ): Promise<ActionResult<AcademicBranch>> {
    const state = readState();
    if (!state.adminRoles.some((a) => a.userId === adminId)) {
      return { ok: false, error: "Administrator access required." };
    }
    const branch: AcademicBranch = {
      id: crypto.randomUUID(),
      collegeId: state.college.id,
      code: payload.code.trim().toUpperCase(),
      name: payload.name.trim(),
      degreeType: payload.degreeType.trim() || "B.Tech",
      isActive: true,
      sortOrder: state.branches.length + 1,
    };
    state.branches.push(branch);
    state.moderationActions.unshift({
      id: crypto.randomUUID(),
      adminId,
      targetUserId: null,
      reportId: null,
      actionType: "config_update",
      reason: `Added academic branch ${branch.code} (${branch.name})`,
      metadata: { entity: "academic_branches", id: branch.id },
      createdAt: new Date().toISOString(),
    });
    writeState(state);
    return { ok: true, data: branch };
  },

  async adminAddLocation(
    adminId: string,
    payload: { name: string; building?: string; description?: string }
  ): Promise<ActionResult<CampusLocation>> {
    const state = readState();
    if (!state.adminRoles.some((a) => a.userId === adminId)) {
      return { ok: false, error: "Administrator access required." };
    }
    const loc: CampusLocation = {
      id: crypto.randomUUID(),
      collegeId: state.college.id,
      name: payload.name.trim(),
      building: payload.building?.trim() || null,
      description: payload.description?.trim() || null,
      isActive: true,
    };
    state.locations.push(loc);
    state.moderationActions.unshift({
      id: crypto.randomUUID(),
      adminId,
      targetUserId: null,
      reportId: null,
      actionType: "config_update",
      reason: `Added campus location ${loc.name}`,
      metadata: { entity: "campus_locations", id: loc.id },
      createdAt: new Date().toISOString(),
    });
    writeState(state);
    return { ok: true, data: loc };
  },

  async adminAddAnnouncement(
    adminId: string,
    payload: { title: string; body: string }
  ): Promise<ActionResult<PlatformAnnouncement>> {
    const state = readState();
    if (!state.adminRoles.some((a) => a.userId === adminId)) {
      return { ok: false, error: "Administrator access required." };
    }
    const ann: PlatformAnnouncement = {
      id: crypto.randomUUID(),
      collegeId: state.college.id,
      title: payload.title.trim(),
      body: payload.body.trim(),
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    state.announcements.unshift(ann);
    writeState(state);
    return { ok: true, data: ann };
  },

  async adminListAuditLogs(adminId: string): Promise<ActionResult<ModerationAction[]>> {
    const state = readState();
    if (!state.adminRoles.some((a) => a.userId === adminId)) {
      return { ok: false, error: "Administrator access required." };
    }
    return { ok: true, data: state.moderationActions };
  },
};
