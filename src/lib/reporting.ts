import type {
  CitizenReport,
  CitizenReportCategory,
  DashboardReportCategory,
  LgaZoneStatus,
  ReportAttachment,
  ReportChannel,
  ReportSeverity,
  ReportSubmissionInput,
  UserProfile,
  VoiceIntakePayload,
} from "@/types";

export const CITIZEN_REPORT_CATEGORIES: {
  value: CitizenReportCategory;
  label: string;
  helper: string;
}[] = [
  { value: "Infrastructure", label: "Infrastructure", helper: "Roads, drainage, electricity, water" },
  { value: "Security", label: "Security", helper: "Safety threats, violence, robbery, patrol gaps" },
  { value: "Health", label: "Health", helper: "Clinics, outbreaks, sanitation, medicine access" },
  { value: "Education", label: "Education", helper: "Schools, classrooms, learning access" },
  { value: "Other", label: "Other", helper: "Any civic issue that does not fit above" },
];

export const DASHBOARD_REPORT_CATEGORIES: DashboardReportCategory[] = [
  "Infrastructure",
  "Safety",
  "Health",
  "Corruption",
  "Emergency",
];

const severityWeight: Record<ReportSeverity, number> = {
  low: 1,
  medium: 2,
  high: 4,
  critical: 8,
};

const severityRank: ReportSeverity[] = ["low", "medium", "high", "critical"];

const keywordSets: Record<DashboardReportCategory, string[]> = {
  Infrastructure: [
    "road",
    "pothole",
    "drainage",
    "water",
    "electricity",
    "power",
    "bridge",
    "streetlight",
    "school",
    "classroom",
    "borehole",
  ],
  Safety: [
    "security",
    "robbery",
    "attack",
    "cult",
    "violence",
    "police",
    "weapon",
    "kidnap",
    "unsafe",
    "patrol",
  ],
  Health: [
    "clinic",
    "hospital",
    "doctor",
    "medicine",
    "cholera",
    "malaria",
    "outbreak",
    "refuse",
    "sanitation",
    "sick",
  ],
  Corruption: [
    "bribe",
    "bribery",
    "extort",
    "fraud",
    "forged",
    "contractor",
    "paid",
    "permit",
    "embezzle",
  ],
  Emergency: [
    "fire",
    "collapsed",
    "trapped",
    "gas leak",
    "pipeline leak",
    "evacuation",
    "flooded homes",
    "rooftop",
    "shooting",
    "death",
  ],
};

const urgentKeywords = [
  "urgent",
  "immediately",
  "now",
  "trapped",
  "fire",
  "collapsed",
  "gas leak",
  "pipeline leak",
  "shooting",
  "death",
  "cholera",
  "evacuation",
  "attack",
  "robbery",
  "cult",
  "pregnant",
  "children",
];

export function normalizePhone(phone?: string) {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("234")) return digits;
  if (digits.startsWith("0") && digits.length === 11) return `234${digits.slice(1)}`;
  // Local number typed without the leading zero, e.g. "814 736 7461".
  if (digits.length === 10) return `234${digits}`;
  return digits;
}

export function attachmentFromFile(file: File): ReportAttachment {
  return {
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name,
    size: file.size,
    type: file.type.startsWith("video") ? "video" : "photo",
  };
}

export function classifyReport(input: {
  intakeCategory?: string;
  description: string;
  attachments?: ReportAttachment[];
}) {
  const description = input.description.trim();
  const lower = description.toLowerCase();
  const selectedCategory = mapIntakeCategory(input.intakeCategory);
  const keywordCategory = bestKeywordCategory(lower);
  const category = keywordCategory === "Emergency" ? "Emergency" : selectedCategory ?? keywordCategory ?? "Infrastructure";
  const severity = classifySeverity(lower, category, input.attachments ?? []);
  const reason = buildReason(category, severity, input.intakeCategory, keywordCategory);

  return { category, severity, reason };
}

export function createReportFromApp(
  input: ReportSubmissionInput,
  user: UserProfile,
  existingReports: CitizenReport[],
): CitizenReport {
  const now = new Date().toISOString();
  const classification = classifyReport({
    intakeCategory: input.category,
    description: input.description,
    attachments: input.attachments,
  });
  const location = {
    state: user.state,
    lga: user.lga,
    ward: user.ward,
  };

  return buildReport({
    channel: "app",
    createdAt: now,
    description: input.description,
    intakeCategory: input.category,
    classification,
    attachments: input.attachments ?? [],
    citizenName: user.name,
    citizenPhone: user.phone,
    location,
    locationConfidence: "registered",
    existingReports,
  });
}

export function createReportFromVoice(
  payload: VoiceIntakePayload,
  matchedUser: UserProfile | null,
  existingReports: CitizenReport[],
): CitizenReport {
  const now = new Date().toISOString();
  const description = (payload.extractedDescription || payload.transcript).trim();
  const classification = classifyReport({
    intakeCategory: payload.extractedCategory,
    description,
    attachments: [],
  });
  const location = matchedUser
    ? { state: matchedUser.state, lga: matchedUser.lga, ward: matchedUser.ward }
    : payload.location ?? {};

  return buildReport({
    channel: "voice",
    createdAt: now,
    description,
    transcript: payload.transcript,
    intakeCategory: payload.extractedCategory || "Unknown",
    classification,
    attachments: [],
    citizenName: matchedUser?.name,
    citizenPhone: matchedUser?.phone || payload.callerPhoneNumber,
    location,
    locationConfidence: matchedUser ? "registered" : payload.location?.lga ? "volunteered" : "unknown",
    existingReports,
  });
}

export function estimateLgaZoneStatus(
  reports: CitizenReport[],
  state?: string,
  lga?: string,
  now = new Date(),
): LgaZoneStatus {
  if (!state || !lga) return "Stable";
  const windowStart = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const rollingReports = reports.filter((report) => {
    const submittedAt = new Date(report.createdAt).getTime();
    return report.state === state && report.lga === lga && submittedAt >= windowStart;
  });
  const score = rollingReports.reduce((total, report) => {
    const ageHours = Math.max(1, (now.getTime() - new Date(report.createdAt).getTime()) / (60 * 60 * 1000));
    const recencyBoost = ageHours <= 24 ? 1.5 : ageHours <= 72 ? 1.2 : 1;
    return total + severityWeight[report.severity] * recencyBoost;
  }, 0);
  const criticalCount = rollingReports.filter((report) => report.severity === "critical").length;

  if (criticalCount >= 3 || score >= 18) return "Critical";
  if (criticalCount >= 1 || score >= 7) return "Elevated";
  return "Stable";
}

export function createReceiptNotification(report: CitizenReport) {
  return {
    id: `report-receipt-${report.referenceId}`,
    title: `Report ${report.referenceId} received`,
    content: `We received your ${report.channel === "voice" ? "phone" : "app"} report. Assigned category: ${report.category}. Severity: ${report.severity}.`,
    source: "Tarie Report Intake",
    sourceAvatar: "TR",
    sourceRole: "Citizen Reporting",
    level: "local" as const,
    date: "Just now",
    isRead: false,
    type: "message" as const,
    relatedReportId: report.id,
    reportReferenceId: report.referenceId,
  };
}

function buildReport(input: {
  channel: ReportChannel;
  createdAt: string;
  description: string;
  transcript?: string;
  intakeCategory: string;
  classification: { category: DashboardReportCategory; severity: ReportSeverity; reason: string };
  attachments: ReportAttachment[];
  citizenName?: string;
  citizenPhone?: string;
  location: { state?: string; lga?: string; ward?: string };
  locationConfidence: CitizenReport["locationConfidence"];
  existingReports: CitizenReport[];
}): CitizenReport {
  const referenceId = generateReferenceId(input.channel);
  const report: CitizenReport = {
    id: referenceId.toLowerCase(),
    referenceId,
    citizenName: input.citizenName,
    citizenPhone: input.citizenPhone,
    state: input.location.state,
    lga: input.location.lga,
    ward: input.location.ward,
    intakeCategory: input.intakeCategory as CitizenReport["intakeCategory"],
    category: input.classification.category,
    severity: input.classification.severity,
    status: input.classification.severity === "critical" ? "Escalated" : "New",
    description: input.description,
    attachments: input.attachments,
    channel: input.channel,
    transcript: input.transcript,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
    locationConfidence: input.locationConfidence,
    classificationReason: input.classification.reason,
    zoneInput: {
      state: input.location.state,
      lga: input.location.lga,
      category: input.classification.category,
      severity: input.classification.severity,
      submittedAt: input.createdAt,
      channel: input.channel,
    },
    estimatedLgaZoneStatus: "Stable",
    aggregationNote:
      "Local estimate only. Confirm final LGA aggregation against the Governance Intelligence Dashboard data layer.",
  };
  report.estimatedLgaZoneStatus = estimateLgaZoneStatus([report, ...input.existingReports], report.state, report.lga);
  return report;
}

function generateReferenceId(channel: ReportChannel) {
  const date = new Date();
  const stamp = [
    date.getFullYear().toString().slice(2),
    `${date.getMonth() + 1}`.padStart(2, "0"),
    `${date.getDate()}`.padStart(2, "0"),
  ].join("");
  const prefix = channel === "voice" ? "TRV" : "TRA";
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${stamp}-${suffix}`;
}

function mapIntakeCategory(category?: string): DashboardReportCategory | null {
  if (!category) return null;
  const normalized = category.toLowerCase();
  if (normalized.includes("emergency")) return "Emergency";
  if (normalized.includes("security") || normalized.includes("safety")) return "Safety";
  if (normalized.includes("health")) return "Health";
  if (normalized.includes("corruption") || normalized.includes("fraud") || normalized.includes("bribe")) return "Corruption";
  if (normalized.includes("education")) return "Infrastructure";
  if (normalized.includes("infrastructure")) return "Infrastructure";
  return null;
}

function bestKeywordCategory(lower: string): DashboardReportCategory | null {
  let winner: DashboardReportCategory | null = null;
  let winnerScore = 0;
  for (const category of DASHBOARD_REPORT_CATEGORIES) {
    const score = keywordSets[category].filter((keyword) => lower.includes(keyword)).length;
    if (score > winnerScore) {
      winner = category;
      winnerScore = score;
    }
  }
  return winner;
}

function classifySeverity(lower: string, category: DashboardReportCategory, attachments: ReportAttachment[]): ReportSeverity {
  let severity: ReportSeverity = "low";
  const urgentHits = urgentKeywords.filter((keyword) => lower.includes(keyword)).length;
  const hasVideo = attachments.some((attachment) => attachment.type === "video");

  if (urgentHits >= 3 || category === "Emergency") severity = "critical";
  else if (urgentHits >= 2 || lower.includes("three times this week") || lower.includes("for over a week")) severity = "high";
  else if (urgentHits >= 1 || lower.includes("blocked") || lower.includes("unsafe")) severity = "medium";

  if (hasVideo && severity !== "critical") {
    severity = severityRank[severityRank.indexOf(severity) + 1];
  }
  return severity;
}

function buildReason(
  category: DashboardReportCategory,
  severity: ReportSeverity,
  intakeCategory?: string,
  keywordCategory?: DashboardReportCategory | null,
) {
  const mappedFrom = intakeCategory ? `Selected intake category: ${intakeCategory}.` : "No intake category supplied.";
  const keywordNote = keywordCategory ? ` Keyword signal matched ${keywordCategory}.` : "";
  return `${mappedFrom}${keywordNote} Stored dashboard category: ${category}. Severity: ${severity}.`;
}
