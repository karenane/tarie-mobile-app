import fs from "node:fs";
import path from "node:path";
import { normalizePhone } from "../src/lib/reporting";
import type { CitizenReport, UserProfile } from "../src/types";

// File-backed stand-in for the future shared reports database. Both the app
// channel and the voice channel write here so the Governance Intelligence
// Dashboard has one place to read zone inputs from once it is connected.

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
  readDb: () => TarieDb;
  upsertCitizen: (profile: UserProfile) => StoredCitizen;
  findCitizenByPhone: (phone?: string) => StoredCitizen | null;
  addReport: (report: CitizenReport, providerMetadata?: Record<string, unknown>) => boolean;
  listReportsByPhone: (phone: string) => CitizenReport[];
  listAllReports: () => CitizenReport[];
}

function emptyDb(): TarieDb {
  return { citizens: [], reports: [], voiceIntakeEvents: [] };
}

export function createStore(dataDir: string): TarieStore {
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

  const upsertCitizen = (profile: UserProfile): StoredCitizen => {
    const normalizedPhone = normalizePhone(profile.phone);
    const id = profile.id || (normalizedPhone ? `citizen-${normalizedPhone}` : `citizen-${Date.now()}`);
    const citizen: StoredCitizen = {
      ...profile,
      id,
      normalizedPhone,
      updatedAt: new Date().toISOString(),
    };
    const db = readDb();
    db.citizens = [
      citizen,
      ...db.citizens.filter((existing) => {
        if (existing.id === citizen.id) return false;
        if (normalizedPhone && existing.normalizedPhone === normalizedPhone) return false;
        return true;
      }),
    ];
    writeDb(db);
    return citizen;
  };

  const findCitizenByPhone = (phone?: string): StoredCitizen | null => {
    const normalized = normalizePhone(phone);
    if (!normalized) return null;
    // Re-derive from the raw phone so stored snapshots never go stale when
    // normalization rules evolve.
    return readDb().citizens.find((citizen) => normalizePhone(citizen.phone) === normalized) ?? null;
  };

  const addReport = (report: CitizenReport, providerMetadata?: Record<string, unknown>): boolean => {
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

  const listReportsByPhone = (phone: string): CitizenReport[] => {
    const normalized = normalizePhone(phone);
    if (!normalized) return [];
    return readDb().reports.filter((report) => normalizePhone(report.citizenPhone) === normalized);
  };

  const listAllReports = (): CitizenReport[] => readDb().reports;

  return { readDb, upsertCitizen, findCitizenByPhone, addReport, listReportsByPhone, listAllReports };
}
