import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from "react";
import { MOCK_ANNOUNCEMENTS } from "@/data/mockData";
import { createReceiptNotification, createReportFromApp, normalizePhone } from "@/lib/reporting";
import { fetchReportsForPhone, pushAppReport, syncCitizen } from "@/lib/reportSync";
import {
  Announcement,
  CitizenReport,
  ReportSubmissionInput,
  UserProfile,
} from "@/types";

interface AppContextType {
  user: UserProfile | null;
  setUser: (user: UserProfile | null) => void;
  isOnboarded: boolean;
  setIsOnboarded: (v: boolean) => void;
  hasSplashed: boolean;
  setHasSplashed: (v: boolean) => void;
  reports: CitizenReport[];
  currentUserReports: CitizenReport[];
  announcements: Announcement[];
  submitReport: (input: ReportSubmissionInput) => CitizenReport;
  syncRemoteReports: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEYS = {
  user: "tarie:user",
  onboarded: "tarie:onboarded",
  reports: "tarie:reports",
  announcements: "tarie:announcements",
};

const REMOTE_SYNC_INTERVAL_MS = 20_000;

function readStoredValue<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
}

function writeStoredValue<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<UserProfile | null>(() => {
    const stored = readStoredValue(STORAGE_KEYS.user, null);
    // Ensure voiceSettings exists for backward compatibility
    if (stored && !('voiceSettings' in stored)) {
      return {
        ...stored,
        voiceSettings: {
          hasCompletedSetup: false,
          assistantName: "Tarié",
          language: "en",
          voicePersona: "female",
        },
      };
    }
    return stored;
  });
  const [isOnboarded, setIsOnboarded] = useState(() => readStoredValue(STORAGE_KEYS.onboarded, false));
  const [hasSplashed, setHasSplashed] = useState(false);
  const [reports, setReports] = useState<CitizenReport[]>(() => readStoredValue(STORAGE_KEYS.reports, []));
  const [announcements, setAnnouncements] = useState<Announcement[]>(() =>
    readStoredValue(STORAGE_KEYS.announcements, MOCK_ANNOUNCEMENTS),
  );

  const reportsRef = useRef(reports);
  useEffect(() => {
    reportsRef.current = reports;
  }, [reports]);

  useEffect(() => writeStoredValue(STORAGE_KEYS.user, user), [user]);
  useEffect(() => writeStoredValue(STORAGE_KEYS.onboarded, isOnboarded), [isOnboarded]);
  useEffect(() => writeStoredValue(STORAGE_KEYS.reports, reports), [reports]);
  useEffect(() => writeStoredValue(STORAGE_KEYS.announcements, announcements), [announcements]);

  const currentUserReports = useMemo(() => {
    if (!user) return [];
    const phone = normalizePhone(user.phone);
    return reports.filter((report) => {
      if (phone && normalizePhone(report.citizenPhone) === phone) return true;
      return report.citizenName === user.name && report.state === user.state && report.lga === user.lga;
    });
  }, [reports, user]);

  const queueReceiptNotification = useCallback((report: CitizenReport) => {
    const notification = createReceiptNotification(report);
    setAnnouncements((prev) => [notification, ...prev.filter((item) => item.id !== notification.id)]);
  }, []);

  // Keep the shared report store aware of this registration so voice reports
  // can be matched to it by phone number.
  useEffect(() => {
    if (user) void syncCitizen(user);
  }, [user]);

  // Cross-channel sync: pull reports filed through other channels (voice) for
  // this phone number, add them to history, and surface the same receipt
  // notification the in-app flow uses.
  const syncRemoteReports = useCallback(async () => {
    const phone = user?.phone;
    if (!phone) return;
    const remote = await fetchReportsForPhone(phone);
    if (!remote) return;
    const known = new Set(reportsRef.current.map((report) => report.referenceId));
    const fresh = remote.filter((report) => !known.has(report.referenceId));
    if (fresh.length === 0) return;
    setReports((prev) => {
      const existing = new Set(prev.map((report) => report.referenceId));
      const additions = fresh.filter((report) => !existing.has(report.referenceId));
      return additions.length ? [...additions, ...prev] : prev;
    });
    fresh.filter((report) => report.channel === "voice").forEach(queueReceiptNotification);
  }, [user?.phone, queueReceiptNotification]);

  useEffect(() => {
    if (!user?.phone) return;
    void syncRemoteReports();
    const interval = window.setInterval(() => void syncRemoteReports(), REMOTE_SYNC_INTERVAL_MS);
    const handleFocus = () => void syncRemoteReports();
    window.addEventListener("focus", handleFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, [user?.phone, syncRemoteReports]);

  const submitReport = (input: ReportSubmissionInput) => {
    if (!user) {
      throw new Error("A registered citizen is required before submitting a report.");
    }
    const report = createReportFromApp(input, user, reports);
    setReports((prev) => [report, ...prev]);
    queueReceiptNotification(report);
    void pushAppReport(report);
    return report;
  };

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        isOnboarded,
        setIsOnboarded,
        hasSplashed,
        setHasSplashed,
        reports,
        currentUserReports,
        announcements,
        submitReport,
        syncRemoteReports,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
};
