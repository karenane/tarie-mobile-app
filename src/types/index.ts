export interface VoiceSettings {
  hasCompletedSetup: boolean;
  assistantName: string;
  language: string;
  voicePersona: "male" | "female";
}

export interface UserProfile {
  id?: string;
  name: string;
  phone?: string;
  country: string;
  state: string;
  lga: string;
  ward?: string;
  avatar?: string;
  joinedDate: string;
  voiceSettings?: VoiceSettings;
}

export type DashboardReportCategory = "Infrastructure" | "Safety" | "Health" | "Corruption" | "Emergency";
export type CitizenReportCategory = "Infrastructure" | "Security" | "Health" | "Education" | "Other";
export type ReportSeverity = "low" | "medium" | "high" | "critical";
export type ReportChannel = "app" | "voice";
export type CitizenReportStatus = "New" | "Under Review" | "Resolved" | "Escalated";
export type LgaZoneStatus = "Stable" | "Elevated" | "Critical";
export type ReportLocationConfidence = "registered" | "volunteered" | "unknown";

export interface ReportAttachment {
  id: string;
  name: string;
  type: "photo" | "video";
  size: number;
}

export interface ReportZoneInput {
  state?: string;
  lga?: string;
  category: DashboardReportCategory;
  severity: ReportSeverity;
  submittedAt: string;
  channel: ReportChannel;
}

export interface CitizenReport {
  id: string;
  referenceId: string;
  citizenName?: string;
  citizenPhone?: string;
  state?: string;
  lga?: string;
  ward?: string;
  intakeCategory: CitizenReportCategory | DashboardReportCategory | "Unknown";
  category: DashboardReportCategory;
  severity: ReportSeverity;
  status: CitizenReportStatus;
  description: string;
  attachments: ReportAttachment[];
  channel: ReportChannel;
  transcript?: string;
  createdAt: string;
  updatedAt: string;
  locationConfidence: ReportLocationConfidence;
  classificationReason: string;
  zoneInput: ReportZoneInput;
  estimatedLgaZoneStatus: LgaZoneStatus;
  aggregationNote: string;
  urgencyFlag?: boolean;
  languageCode?: string;
  zoneStatusAtTimeOfReport?: LgaZoneStatus;
}

export interface ReportSubmissionInput {
  category: CitizenReportCategory;
  description: string;
  attachments?: ReportAttachment[];
}

export interface VoiceIntakeLocation {
  state?: string;
  lga?: string;
  ward?: string;
}

export interface VoiceIntakePayload {
  transcript: string;
  extractedCategory?: string;
  extractedDescription?: string;
  callerPhoneNumber: string;
  location?: VoiceIntakeLocation;
  providerMetadata?: Record<string, unknown>;
  languageCode?: string;
  zoneStatusAtCallStart?: LgaZoneStatus;
  urgencyFlag?: boolean;
}

export interface VoiceIntakeResult {
  report: CitizenReport;
  matchedCitizen: boolean;
  notificationQueued: boolean;
  urgencyFlag: boolean;
  zoneStatusAtTimeOfReport: LgaZoneStatus;
}

export interface Post {
  id: string;
  author: string;
  authorAvatar: string;
  content: string;
  mediaType?: 'image' | 'video' | 'document';
  mediaUrls?: string[];
  likes: number;
  comments: number;
  shares: number;
  timestamp: string;
  isLiked?: boolean;
  type?: 'regular' | 'verification';
  level?: 'national' | 'state' | 'local';
  verificationStatus?: 'verified' | 'pending' | 'disputed';
}

export interface Proposal {
  id: string;
  title: string;
  description: string;
  author: string;
  status: 'active' | 'closed' | 'pending';
  votesFor: number;
  votesAgainst: number;
  totalVotes: number;
  deadline: string;
  category: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  source: string;
  sourceAvatar?: string;
  sourceRole?: string;
  level: 'national' | 'state' | 'local';
  date: string;
  isRead?: boolean;
  type?: 'memo' | 'message' | 'video' | 'campaign';
  videoUrl?: string;
  recipientCount?: number;
  relatedReportId?: string;
  reportReferenceId?: string;
}
