export type AccountStatus =
  | "active"
  | "suspended"
  | "banned"
  | "deactivated"
  | "deletion_requested";

export type ConnectionIntention =
  | "study_partner"
  | "make_friends"
  | "social_connections"
  | "open_to_anything";

export type StudyStyle =
  | "silent_study"
  | "collaborative_study"
  | "casual_study_and_conversation"
  | "group_study"
  | "coffee_and_study";

export type ConnectionRequestStatus =
  | "pending"
  | "accepted"
  | "declined"
  | "cancelled";

export type SessionParticipantStatus =
  | "pending"
  | "confirmed"
  | "declined"
  | "left"
  | "removed";

export type StudySessionStatus = "upcoming" | "cancelled" | "completed";

export type ReportCategory =
  | "harassment"
  | "spam"
  | "impersonation"
  | "inappropriate_behaviour"
  | "unwanted_advances"
  | "fake_profile"
  | "other";

export type ReportStatus = "pending" | "under_review" | "resolved" | "dismissed";

export type AdminRoleType = "moderator" | "admin" | "super_admin";

export type NotificationType =
  | "connection_request"
  | "connection_accepted"
  | "new_message"
  | "session_invitation"
  | "session_join_request"
  | "session_join_accepted"
  | "session_join_declined"
  | "session_reminder"
  | "session_updated"
  | "session_cancelled"
  | "moderation_update";

export interface AvailabilitySlot {
  day: string;
  window: string;
}

export interface College {
  id: string;
  name: string;
  shortName: string;
  emailDomain: string;
  city: string;
  isActive: boolean;
}

export interface AcademicBranch {
  id: string;
  collegeId: string;
  code: string;
  name: string;
  degreeType: string;
  isActive: boolean;
  sortOrder: number;
}

export interface AcademicYear {
  id: string;
  collegeId: string;
  label: string;
  yearNumber: number;
  isActive: boolean;
  sortOrder: number;
}

export interface CampusLocation {
  id: string;
  collegeId: string;
  name: string;
  building: string | null;
  description: string | null;
  isActive: boolean;
}

export interface SessionTypeConfig {
  id: string;
  slug: StudyStyle;
  label: string;
  description: string | null;
  isActive: boolean;
  sortOrder: number;
}

export interface Interest {
  id: string;
  name: string;
  category: string;
  isActive: boolean;
}

export interface UserPreferences {
  userId: string;
  discoverable: boolean;
  showAvailability: boolean;
  showInstagram: boolean;
  showStudySessions: boolean;
  showMusicMovies: boolean;
  studyRouletteOptIn: boolean;
  rouletteWindow: string;
  rouletteSessionType: StudyStyle;
  rouletteDurationMinutes: number;
  rouletteGroupPreference: "individual" | "group" | "either";
  rouletteSubject: string | null;
  preferredBranchIds: string[];
  preferredYearIds: string[];
  preferredIntentions: ConnectionIntention[];
}

export interface PublicProfile {
  id: string;
  collegeId: string;
  fullName: string;
  avatarUrl: string | null;
  branchId: string | null;
  branchCode?: string | null;
  branchName?: string | null;
  academicYearId: string | null;
  academicYearLabel?: string | null;
  bio: string;
  intentions: ConnectionIntention[];
  interests: Interest[];
  hobbies: string[];
  favouriteMusic: string | null;
  favouriteMovies: string | null;
  instagramUsername: string | null;
  preferredStudyTimings: string[];
  preferredStudyLocationId: string | null;
  preferredStudyLocationName?: string | null;
  preferredStudyStyle: StudyStyle | null;
  availabilityNote: string | null;
  availabilitySlots: AvailabilitySlot[];
  onboardingCompleted: boolean;
  emailVerified: boolean;
  accountStatus: AccountStatus;
  lastActiveAt: string;
  createdAt: string;
  preferences?: UserPreferences;
}

export interface ConnectionRequest {
  id: string;
  senderId: string;
  receiverId: string;
  status: ConnectionRequestStatus;
  introNote: string | null;
  respondedAt: string | null;
  createdAt: string;
  updatedAt: string;
  sender?: PublicProfile;
  receiver?: PublicProfile;
}

export interface Connection {
  id: string;
  userAId: string;
  userBId: string;
  requestId: string | null;
  createdAt: string;
  peer?: PublicProfile;
  conversationId?: string;
}

export interface ConversationSummary {
  id: string;
  connectionId: string;
  peer: PublicProfile;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  unreadCount: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
}

export interface StudySession {
  id: string;
  collegeId: string;
  hostId: string;
  host?: PublicProfile;
  title: string;
  description: string;
  sessionDate: string;
  startTime: string;
  startsAt: string;
  durationMinutes: number;
  locationId: string;
  locationName?: string;
  sessionType: StudyStyle;
  maxParticipants: number;
  confirmedCount: number;
  pendingCount?: number;
  subjectTag: string | null;
  approvalRequired: boolean;
  status: StudySessionStatus;
  viewerStatus?: SessionParticipantStatus | null;
  participants?: Array<{
    userId: string;
    status: SessionParticipantStatus;
    joinedAt: string;
    profile: PublicProfile;
  }>;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  linkUrl: string | null;
  actorId: string | null;
  entityType: string | null;
  entityId: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface UserBlock {
  id: string;
  blockerId: string;
  blockedId: string;
  reason: string | null;
  createdAt: string;
  blockedProfile?: PublicProfile;
}

export interface UserReport {
  id: string;
  reporterId: string;
  reportedUserId: string;
  category: ReportCategory;
  description: string;
  evidenceNotes: string | null;
  contextType: string | null;
  contextId: string | null;
  status: ReportStatus;
  moderationNotes: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  reporterName?: string;
  reportedUserName?: string;
}

export interface ModerationAction {
  id: string;
  adminId: string;
  targetUserId: string | null;
  reportId: string | null;
  actionType:
    | "warning"
    | "suspend"
    | "ban"
    | "restore"
    | "report_status_change"
    | "config_update";
  reason: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface PlatformAnnouncement {
  id: string;
  collegeId: string | null;
  title: string;
  body: string;
  isActive: boolean;
  createdAt: string;
}

export interface CompatibilityBreakdown {
  score: number;
  sharedInterestsScore: number;
  availabilityScore: number;
  studyPreferenceScore: number;
  academicOverlapScore: number;
  sharedInterestNames: string[];
  reasons: string[];
}

export interface DiscoveryCandidate {
  profile: PublicProfile;
  compatibility: CompatibilityBreakdown;
  connectionStatus:
    | "none"
    | "outgoing_pending"
    | "incoming_pending"
    | "connected";
  pendingRequestId?: string;
  conversationId?: string;
}
