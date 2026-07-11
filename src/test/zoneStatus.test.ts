import { describe, expect, it } from "vitest";
import { estimateLgaZoneStatus } from "@/lib/reporting";
import { CitizenReport, ReportSeverity } from "@/types";

const NOW = new Date("2026-07-11T12:00:00Z");

function makeReport(severity: ReportSeverity, ageHours: number, lga = "Warri South", state = "Delta"): CitizenReport {
  const createdAt = new Date(NOW.getTime() - ageHours * 60 * 60 * 1000).toISOString();
  return {
    id: `test-${severity}-${ageHours}-${Math.random()}`,
    referenceId: `TRA-TEST-${Math.random().toString(36).slice(2, 6)}`,
    state,
    lga,
    intakeCategory: "Infrastructure",
    category: "Infrastructure",
    severity,
    status: "New",
    description: "Test report",
    attachments: [],
    channel: "app",
    createdAt,
    updatedAt: createdAt,
    locationConfidence: "registered",
    classificationReason: "test",
    zoneInput: {
      state,
      lga,
      category: "Infrastructure",
      severity,
      submittedAt: createdAt,
      channel: "app",
    },
    estimatedLgaZoneStatus: "Stable",
    aggregationNote: "test",
  };
}

describe("estimateLgaZoneStatus", () => {
  it("returns Stable when there are no reports", () => {
    expect(estimateLgaZoneStatus([], "Delta", "Warri South", NOW)).toBe("Stable");
  });

  it("stays Stable on a single low-severity report", () => {
    const reports = [makeReport("low", 48)];
    expect(estimateLgaZoneStatus(reports, "Delta", "Warri South", NOW)).toBe("Stable");
  });

  it("elevates on a single critical report", () => {
    const reports = [makeReport("critical", 2)];
    expect(estimateLgaZoneStatus(reports, "Delta", "Warri South", NOW)).toBe("Elevated");
  });

  it("elevates on volume of recent medium reports", () => {
    const reports = [makeReport("medium", 5), makeReport("medium", 10), makeReport("medium", 20)];
    expect(estimateLgaZoneStatus(reports, "Delta", "Warri South", NOW)).toBe("Elevated");
  });

  it("goes Critical when the severity-weighted score crosses the threshold", () => {
    const reports = [makeReport("critical", 3), makeReport("critical", 6)];
    expect(estimateLgaZoneStatus(reports, "Delta", "Warri South", NOW)).toBe("Critical");
  });

  it("goes Critical on three critical reports even when older", () => {
    const reports = [makeReport("critical", 90), makeReport("critical", 100), makeReport("critical", 110)];
    expect(estimateLgaZoneStatus(reports, "Delta", "Warri South", NOW)).toBe("Critical");
  });

  it("ignores reports outside the 7-day rolling window", () => {
    const reports = [makeReport("critical", 24 * 8)];
    expect(estimateLgaZoneStatus(reports, "Delta", "Warri South", NOW)).toBe("Stable");
  });

  it("only counts reports from the queried LGA", () => {
    const reports = [makeReport("critical", 2, "Ughelli North")];
    expect(estimateLgaZoneStatus(reports, "Delta", "Warri South", NOW)).toBe("Stable");
  });
});
