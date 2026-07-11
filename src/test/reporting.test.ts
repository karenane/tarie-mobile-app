import { describe, expect, it } from "vitest";
import { createReportFromApp, createReportFromVoice, normalizePhone } from "@/lib/reporting";
import { UserProfile } from "@/types";

const user: UserProfile = {
  id: "citizen-2348000000000",
  name: "Test Citizen",
  phone: "+234 800 000 0000",
  country: "Nigeria",
  state: "Delta",
  lga: "Warri South",
  ward: "Ward 3",
  joinedDate: "Jul 11, 2026",
};

describe("reporting", () => {
  it("creates an app report with a dashboard category and reference ID", () => {
    const report = createReportFromApp(
      {
        category: "Security",
        description: "Robbery on commercial buses has happened three times this week near the bypass.",
      },
      user,
      [],
    );

    expect(report.referenceId).toMatch(/^TRA-/);
    expect(report.category).toBe("Safety");
    expect(report.channel).toBe("app");
    expect(report.locationConfidence).toBe("registered");
  });

  it("creates a voice report from the same classification path", () => {
    const report = createReportFromVoice(
      {
        transcript: "There is a gas leak near homes and people need evacuation immediately.",
        extractedCategory: "Other",
        extractedDescription: "Gas leak near homes and people need evacuation immediately.",
        callerPhoneNumber: "08000000000",
      },
      user,
      [],
    );

    expect(report.referenceId).toMatch(/^TRV-/);
    expect(report.category).toBe("Emergency");
    expect(report.severity).toBe("critical");
    expect(report.channel).toBe("voice");
  });

  it("normalizes Nigerian phone numbers for identity matching", () => {
    expect(normalizePhone("+234 800 000 0000")).toBe(normalizePhone("08000000000"));
    expect(normalizePhone("814 736 7461")).toBe(normalizePhone("+234 814 736 7461"));
    expect(normalizePhone("08147367461")).toBe(normalizePhone("8147367461"));
  });
});
