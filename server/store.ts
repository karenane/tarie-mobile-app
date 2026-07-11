import fs from "node:fs";
import path from "node:path";
import { normalizePhone } from "../src/lib/reporting";
import type { CitizenReport, UserProfile } from "../src/types";

// Shared reports store used by both the app channel and the voice channel so
// the Governance Intelligence Dashboard has one place to read zone inputs
// from. Two implementations exist: this local file store (zero setup, used as
// the fallback) and the Supabase store in supabaseStore.ts (used automatically
// when SUPABASE_URL and a key are present in the environment).

export interface StoredCitizen extends UserProfile {
  id: string;
  normalizedPhone: string;
  updatedAt: string;
}

export interface VoiceIntakeEvent {
  referenceId: string;
  receivedAt: string;
  providerMetadata?: Record<string, unknown>;
}

export interface TarieDb {
  citizens: StoredCitizen[];
  reports: CitizenReport[];
  voiceIntakeEvents: VoiceIntakeEvent[];
}

export interface TarieStore {
  upsertCitizen: (profile: UserProfile) => Promise<StoredCitizen>;
  findCitizenByPhone: (phone?: string) => Promise<StoredCitizen | null>;
  addReport: (report: CitizenReport, providerMetadata?: Record<string, unknown>) => Promise<boolean>;
  listReportsByPhone: (phone: string) => Promise<CitizenReport[]>;
  listAllReports: () => Promise<CitizenReport[]>;
}

function emptyDb(): TarieDb {
  return { citizens: [], reports: [], voiceIntakeEvents: [] };
}

export function buildStoredCitizen(profile: UserProfile): StoredCitizen {
  const normalizedPhone = normalizePhone(profile.phone);
  const id = profile.id || (normalizedPhone ? `citizen-${normalizedPhone}` : `citizen-${Date.now()}`);
  return {
    ...profile,
    id,
    normalizedPhone,
    updatedAt: new Date().toISOString(),
  };
}

export function createFileStore(dataDir: string): TarieStore {
  const dbFile = path.join(dataDir, "db.json");

  const readDb = (): TarieDb => {
    try {
      const parsed = JSON.parse(fs.readFileSync(dbFile, "utf8")) as Partial<TarieDb>;
      return {
        citizens: Array.isArray(parsed.citizens) ? parsed.citizens : [],
        reports: Array.isArray(parsed.reports) ? parsed.reports : [],
        voiceIntakeEvents: Array.isArray(parsed.voiceIntakeEvents) ? parsed.voiceIntakeEvents : [],
      };
    } catch {
      return emptyDb();
    }
  };

  const writeDb = (db: TarieDb) => {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(dbFile, JSON.stringify(db, null, 2));
  };

  const upsertCitizen = async (profile: UserProfile): Promise<StoredCitizen> => {
    const citizen = buildStoredCitizen(profile);
    const db = readDb();
    db.citizens = [
      citizen,
      ...db.citizens.filter((existing) => {
        if (existing.id === citizen.id) return false;
        if (citizen.normalizedPhone && existing.normalizedPhone === citizen.normalizedPhone) return false;
        return true;
      }),
    ];
    writeDb(db);
    return citizen;
  };

  const findCitizenByPhone = async (phone?: string): Promise<StoredCitizen | null> => {
    const normalized = normalizePhone(phone);
    if (!normalized) return null;
    // Re-derive from the raw phone so stored snapshots never go stale when
    // normalization rules evolve.
    return readDb().citizens.find((citizen) => normalizePhone(citizen.phone) === normalized) ?? null;
  };

  const addReport = async (
    report: CitizenReport,
    providerMetadata?: Record<string, unknown>,
  ): Promise<boolean> => {
    const db = readDb();
    if (db.reports.some((existing) => existing.referenceId === report.referenceId)) {
      return false;
    }
    db.reports = [report, ...db.reports];
    if (providerMetadata) {
      db.voiceIntakeEvents = [
        { referenceId: report.referenceId, receivedAt: new Date().toISOString(), providerMetadata },
        ...db.voiceIntakeEvents,
      ];
    }
    writeDb(db);
    return true;
  };

  const listReportsByPhone = async (phone: string): Promise<CitizenReport[]> => {
    const normalized = normalizePhone(phone);
    if (!normalized) return [];
    return readDb().reports.filter((report) => normalizePhone(report.citizenPhone) === normalized);
  };

  const listAllReports = async (): Promise<CitizenReport[]> => readDb().reports;

  return { upsertCitizen, findCitizenByPhone, addReport, listReportsByPhone, listAllReports };
}
