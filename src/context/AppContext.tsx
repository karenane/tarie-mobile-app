import React, { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { MOCK_ANNOUNCEMENTS } from "@/data/mockData";
import { createReceiptNotification, createReportFromApp, createReportFromVoice, normalizePhone } from "@/lib/reporting";
import {
  Announcement,
  CitizenReport,
  ReportSubmissionInput,
  UserProfile,
  VoiceIntakePayload,
  VoiceIntakeResult,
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
  processVoiceIntake: (payload: VoiceIntakePayload) => VoiceIntakeResult;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEYS = {
  user: "tarie:user",
  onboarded: "tarie:onboarded",
  reports: "tarie:reports",
  announcements: "tarie:announcements",
};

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
  const [user, setUser] = useState<UserProfile | null>(() => readStoredValue(STORAGE_KEYS.user, null));
  const [isOnboarded, setIsOnboarded] = useState(() => readStoredValue(STORAGE_KEYS.onboarded, false));
  const [hasSplashed, setHasSplashed] = useState(false);
  const [reports, setReports] = useState<CitizenReport[]>(() => readStoredValue(STORAGE_KEYS.reports, []));
  const [announcements, setAnnouncements] = useState<Announcement[]>(() =>
    readStoredValue(STORAGE_KEYS.announcements, MOCK_ANNOUNCEMENTS),
  );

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

  const queueReceiptNotification = (report: CitizenReport) => {
    const notification = createReceiptNotification(report);
    setAnnouncements((prev) => [notification, ...prev.filter((item) => item.id !== notification.id)]);
  };

  const submitReport = (input: ReportSubmissionInput) => {
    if (!user) {
      throw new Error("A registered citizen is required before submitting a report.");
    }
    const report = createReportFromApp(input, user, reports);
    setReports((prev) => [report, ...prev]);
    queueReceiptNotification(report);
    return report;
  };

  const processVoiceIntake = (payload: VoiceIntakePayload): VoiceIntakeResult => {
    const matchedCitizen = Boolean(user?.phone && normalizePhone(user.phone) === normalizePhone(payload.callerPhoneNumber));
    const report = createReportFromVoice(payload, matchedCitizen ? user : null, reports);
    setReports((prev) => [report, ...prev]);
    if (matchedCitizen) queueReceiptNotification(report);
    return {
      report,
      matchedCitizen,
      notificationQueued: matchedCitizen,
    };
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
        processVoiceIntake,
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
