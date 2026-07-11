import { normalizePhone } from "../src/lib/reporting";
import type { CitizenReport, UserProfile } from "../src/types";
import { buildStoredCitizen, type StoredCitizen, type TarieStore } from "./store";

// Supabase-backed implementation of the shared reports store, talking to
// PostgREST directly so no SDK dependency is needed. The schema it expects is
// supabase/schema.sql. Writes always compute normalization with the current
// rules in src/lib/reporting.ts, and citizen lookup re-derives from the raw
// phone as a fallback so stored snapshots never go stale.

export interface SupabaseConfig {
  url: string;
  key: string;
}

interface CitizenRow {
  id: string;
  name: string;
  phone: string;
  normalized_phone: string | null;
  updated_at: string;
  profile: StoredCitizen;
}

interface ReportRow {
  reference_id: string;
  channel: string;
  category: string;
  severity: string;
  status: string;
  state: string | null;
  lga: string | null;
  ward: string | null;
  normalized_phone: string | null;
  created_at: string;
  payload: CitizenReport;
}

const MAX_ROWS = 1000;

function rowToCitizen(row: CitizenRow): StoredCitizen {
  return {
    ...row.profile,
    id: row.id,
    normalizedPhone: row.normalized_phone ?? "",
    updatedAt: row.updated_at,
  };
}

function citizenToRow(citizen: StoredCitizen): Omit<CitizenRow, "normalized_phone"> & {
  normalized_phone: string | null;
} {
  return {
    id: citizen.id,
    name: citizen.name,
    phone: citizen.phone ?? "",
    normalized_phone: citizen.normalizedPhone || null,
    updated_at: citizen.updatedAt,
    profile: citizen,
  };
}

function reportToRow(report: CitizenReport): ReportRow {
  return {
    reference_id: report.referenceId,
    channel: report.channel,
    category: report.category,
    severity: report.severity,
    status: report.status,
    state: report.state ?? null,
    lga: report.lga ?? null,
    ward: report.ward ?? null,
    normalized_phone: normalizePhone(report.citizenPhone) || null,
    created_at: report.createdAt,
    payload: report,
  };
}

async function rest(
  config: SupabaseConfig,
  path: string,
  init?: RequestInit & { prefer?: string },
): Promise<unknown> {
  const response = await fetch(`${config.url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      "Content-Type": "application/json",
      ...(init?.prefer ? { Prefer: init.prefer } : {}),
    },
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Supabase ${init?.method ?? "GET"} ${path} failed (${response.status}): ${detail}`);
  }
  if (response.status === 204) return null;
  const raw = await response.text();
  return raw ? JSON.parse(raw) : null;
}

// Confirms the project is reachable and the schema has been applied, so the
// API plugin can fall back to the file store with a clear message otherwise.
export async function checkSupabaseStore(config: SupabaseConfig): Promise<{ ok: boolean; error?: string }> {
  try {
    await rest(config, "citizens?select=id&limit=1");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

export function createSupabaseStore(config: SupabaseConfig): TarieStore {
  const upsertCitizen = async (profile: UserProfile): Promise<StoredCitizen> => {
    const citizen = buildStoredCitizen(profile);
    // Phone is the cross-channel identity, so merge on it when present.
    const conflictTarget = citizen.normalizedPhone ? "normalized_phone" : "id";
    await rest(config, `citizens?on_conflict=${conflictTarget}`, {
      method: "POST",
      prefer: "resolution=merge-duplicates,return=minimal",
      body: JSON.stringify([citizenToRow(citizen)]),
    });
    return citizen;
  };

  const findCitizenByPhone = async (phone?: string): Promise<StoredCitizen | null> => {
    const normalized = normalizePhone(phone);
    if (!normalized) return null;
    const exact = (await rest(
      config,
      `citizens?normalized_phone=eq.${encodeURIComponent(normalized)}&limit=1`,
    )) as CitizenRow[];
    if (exact[0]) return rowToCitizen(exact[0]);
    // Fallback scan re-deriving from the raw phone, in case rows were written
    // under older normalization rules.
    const all = (await rest(config, `citizens?select=*&limit=${MAX_ROWS}`)) as CitizenRow[];
    return all.map(rowToCitizen).find((citizen) => normalizePhone(citizen.phone) === normalized) ?? null;
  };

  const addReport = async (
    report: CitizenReport,
    providerMetadata?: Record<string, unknown>,
  ): Promise<boolean> => {
    const inserted = (await rest(config, "reports?on_conflict=reference_id", {
      method: "POST",
      prefer: "resolution=ignore-duplicates,return=representation",
      body: JSON.stringify([reportToRow(report)]),
    })) as ReportRow[] | null;
    const added = Array.isArray(inserted) && inserted.length > 0;
    if (added && providerMetadata) {
      await rest(config, "voice_intake_events", {
        method: "POST",
        prefer: "return=minimal",
        body: JSON.stringify([{ reference_id: report.referenceId, provider_metadata: providerMetadata }]),
      });
    }
    return added;
  };

  const listReportsByPhone = async (phone: string): Promise<CitizenReport[]> => {
    const normalized = normalizePhone(phone);
    if (!normalized) return [];
    const rows = (await rest(
      config,
      `reports?normalized_phone=eq.${encodeURIComponent(normalized)}&order=created_at.desc&limit=${MAX_ROWS}`,
    )) as ReportRow[];
    return rows.map((row) => row.payload);
  };

  const listAllReports = async (): Promise<CitizenReport[]> => {
    const rows = (await rest(
      config,
      `reports?select=*&order=created_at.desc&limit=${MAX_ROWS}`,
    )) as ReportRow[];
    return rows.map((row) => row.payload);
  };

  return { upsertCitizen, findCitizenByPhone, addReport, listReportsByPhone, listAllReports };
}
