import type { CitizenReport, UserProfile } from "@/types";

// Thin client for the local reporting API mounted by server/apiPlugin.ts.
// Every call fails silently so the app keeps working when no API is mounted
// (static hosting, offline); local state remains the source for this device.

const JSON_HEADERS = { "Content-Type": "application/json" };

export async function syncCitizen(user: UserProfile): Promise<void> {
  try {
    await fetch("/api/citizens/sync", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify(user),
    });
  } catch {
    // No API reachable; registration stays local until the next sync.
  }
}

export async function pushAppReport(report: CitizenReport): Promise<void> {
  try {
    await fetch("/api/reports/sync", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify(report),
    });
  } catch {
    // No API reachable; the report is already stored locally.
  }
}

export async function fetchReportsForPhone(phone?: string): Promise<CitizenReport[] | null> {
  if (!phone) return null;
  try {
    const response = await fetch(`/api/reports?phone=${encodeURIComponent(phone)}`);
    if (!response.ok) return null;
    const data = (await response.json()) as { reports?: CitizenReport[] };
    return Array.isArray(data.reports) ? data.reports : null;
  } catch {
    return null;
  }
}
