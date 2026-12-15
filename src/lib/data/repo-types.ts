import type {
  AcademicBranch,
  AcademicYear,
  AdminRoleType,
  CampusLocation,
  College,
  ConnectionIntention,
  Interest,
  PlatformAnnouncement,
  PublicProfile,
  SessionTypeConfig,
  StudyStyle,
} from "@/lib/domain/types";

export interface SessionActor {
  userId: string;
  email: string;
  emailVerified: boolean;
  isAdmin: boolean;
  adminRole: AdminRoleType | null;
  profile: PublicProfile | null;
}

export interface CampusMetadata {
  college: College;
  branches: AcademicBranch[];
  academicYears: AcademicYear[];
  locations: CampusLocation[];
  sessionTypes: SessionTypeConfig[];
  interests: Interest[];
  announcements: PlatformAnnouncement[];
}

export interface DiscoveryFilters {
  search?: string;
  branchId?: string;
  academicYearId?: string;
  interestId?: string;
  studyStyle?: StudyStyle;
  intention?: ConnectionIntention;
  availabilityOnly?: boolean;
  page?: number;
  pageSize?: number;
}

export interface SessionFilters {
  date?: string;
  locationId?: string;
  sessionType?: StudyStyle;
  search?: string;
  onlyMine?: boolean;
}

export interface AdminUserSummary {
  id: string;
  fullName: string;
  institutionalEmail: string;
  branchCode: string | null;
  academicYearLabel: string | null;
  emailVerified: boolean;
  onboardingCompleted: boolean;
  accountStatus: PublicProfile["accountStatus"];
  suspendedUntil: string | null;
  adminRole: AdminRoleType | null;
  createdAt: string;
}

export interface AdminDashboardStats {
  totalUsers: number;
  verifiedUsers: number;
  activeUsers: number;
  pendingReports: number;
  activeStudySessions: number;
}

export interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}
