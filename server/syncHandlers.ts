import { estimateLgaZoneStatus } from "../src/lib/reporting";
import type { CitizenReport, LgaZoneStatus, UserProfile } from "../src/types";
import type { JsonResult } from "./voiceIntakeHandler";
import type { TarieStore } from "./store";

// Dashboard color mapping: the Governance Intelligence Dashboard renders zone
// status as green/yellow/red tiles (see state-intelligence-grid mock-data.ts).
const ZONE_COLOR: Record<LgaZoneStatus, "green" | "yellow" | "red"> = {
  Stable: "green",
  Elevated: "yellow",
  Critical: "red",
};

const ZONE_WINDOW_DAYS = 7;

export async function handleCitizenSync(rawBody: unknown, store: TarieStore): Promise<JsonResult> {
  if (!rawBody || typeof rawBody !== "object") {
    return { status: 400, body: { error: "Citizen sync payload must be an object." } };
  }
  const profile = rawBody as UserProfile;
  if (!profile.name || !profile.state || !profile.lga) {
    return { status: 400, body: { error: "Citizen sync requires name, state, and lga." } };
  }
  const citizen = await store.upsertCitizen(profile);
  return { status: 200, body: { id: citizen.id, normalizedPhone: citizen.normalizedPhone } };
}

export async function handleReportSync(rawBody: unknown, store: TarieStore): Promise<JsonResult> {
  if (!rawBody || typeof rawBody !== "object") {
    return { status: 400, body: { error: "Report sync payload must be an object." } };
  }
  const report = rawBody as CitizenReport;
  if (!report.referenceId || !report.description || !report.channel) {
    return { status: 400, body: { error: "Report sync requires referenceId, description, and channel." } };
  }
  const added = await store.addReport(report);
  return { status: 200, body: { stored: true, added } };
}

export async function handleListReports(phone: string | null, store: TarieStore): Promise<JsonResult> {
  if (!phone) {
    return { status: 400, body: { error: "The phone query parameter is required." } };
  }
  return { status: 200, body: { reports: await store.listReportsByPhone(phone) } };
}

// Stand-in zone aggregation over the shared store. This is the shape proposed
// for the Governance Intelligence Dashboard; the final aggregation contract
// still needs to be confirmed against that repo, where zone status is
// currently hardcoded mock data.
export async function handleZoneSummary(store: TarieStore): Promise<JsonResult> {
  const reports = await store.listAllReports();
  const now = new Date();
  const windowStart = now.getTime() - ZONE_WINDOW_DAYS * 24 * 60 * 60 * 1000;

  const lgaKeys = new Map<string, { state: string; lga: string }>();
  for (const report of reports) {
    if (report.state && report.lga) {
      lgaKeys.set(`${report.state}|${report.lga}`, { state: report.state, lga: report.lga });
    }
  }

  const zones = [...lgaKeys.values()].map(({ state, lga }) => {
    const zoneReports = reports.filter(
      (report) =>
        report.state === state &&
        report.lga === lga &&
        new Date(report.createdAt).getTime() >= windowStart,
    );
    const status = estimateLgaZoneStatus(reports, state, lga, now);
    const lastReportAt = zoneReports
      .map((report) => report.createdAt)
      .sort()
      .at(-1);
    return {
      state,
      lga,
      status,
      color: ZONE_COLOR[status],
      reportCount: zoneReports.length,
      lastReportAt: lastReportAt ?? null,
    };
  });

  const statusRank: Record<LgaZoneStatus, number> = { Critical: 0, Elevated: 1, Stable: 2 };
  zones.sort((a, b) => statusRank[a.status] - statusRank[b.status] || b.reportCount - a.reportCount);

  return {
    status: 200,
    body: {
      windowDays: ZONE_WINDOW_DAYS,
      zones,
      aggregationNote:
        "Stand-in aggregation computed from citizen reports in this store. Confirm the final zone logic against the Governance Intelligence Dashboard before production use.",
    },
  };
}

// Single-zone lookup: used by VoiceDemoPage on call start to get the citizen's
// current zone status for the urgency tagging closed loop.
export async function handleZoneLookup(
  state: string,
  lga: string,
  store: TarieStore,
): Promise<JsonResult> {
  const reports = await store.listAllReports();
  const now = new Date();

  // Include the citizen's own reports in the calculation
  const matchingReports = reports.filter(
    (report) => report.state === state && report.lga === lga,
  );

  const status = estimateLgaZoneStatus(matchingReports, state, lga, now);

  // Check for high-severity reports in the last 24 hours for urgent flag
  const recentCritical = matchingReports.filter(
    (report) =>
      report.severity === "critical" &&
      now.getTime() - new Date(report.createdAt).getTime() < 24 * 60 * 60 * 1000,
  ).length;

  return {
    status: 200,
    body: {
      state,
      lga,
      zoneStatus: status,
      color: ZONE_COLOR[status],
      reportCount: matchingReports.length,
      recentCriticalCount: recentCritical,
      lastReportAt: matchingReports
        .map((report) => report.createdAt)
        .sort()
        .at(-1) ?? null,
    },
  };
}
