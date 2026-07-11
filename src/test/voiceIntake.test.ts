import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createFileStore, type TarieStore } from "../../server/store";
import { handleVoiceIntake } from "../../server/voiceIntakeHandler";
import { handleListReports, handleReportSync, handleZoneSummary } from "../../server/syncHandlers";
import { UserProfile } from "@/types";

const registeredCitizen: UserProfile = {
  id: "citizen-2348000000000",
  name: "Test Citizen",
  phone: "+234 800 000 0000",
  country: "Nigeria",
  state: "Delta",
  lga: "Warri South",
  ward: "Ward 3",
  joinedDate: "Jul 11, 2026",
};

describe("voice intake endpoint handler", () => {
  let dataDir: string;
  let store: TarieStore;

  beforeEach(() => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "tarie-store-"));
    store = createFileStore(dataDir);
  });

  afterEach(() => {
    fs.rmSync(dataDir, { recursive: true, force: true });
  });

  it("files a matched voice report with the registered location and queues the notification", async () => {
    await store.upsertCitizen(registeredCitizen);

    const result = await handleVoiceIntake(
      {
        transcript: "The drainage has been blocked for over a week and children cannot get to school safely.",
        extractedCategory: "Infrastructure",
        extractedDescription: "Blocked drainage for over a week. Children cannot get to school safely.",
        callerPhoneNumber: "08000000000",
        providerMetadata: { provider: "test", callId: "call-1" },
      },
      store,
    );

    expect(result.status).toBe(200);
    expect(result.body.referenceId).toMatch(/^TRV-/);
    expect(result.body.matchedCitizen).toBe(true);
    expect(result.body.notificationQueued).toBe(true);

    const stored = (await store.listAllReports())[0];
    expect(stored.channel).toBe("voice");
    expect(stored.state).toBe("Delta");
    expect(stored.lga).toBe("Warri South");
    expect(stored.locationConfidence).toBe("registered");
  });

  it("stores an unmatched report with the volunteered location and no notification", async () => {
    const result = await handleVoiceIntake(
      {
        transcript: "There was an armed robbery at the market junction last night.",
        extractedCategory: "Security",
        extractedDescription: "Armed robbery at the market junction last night.",
        callerPhoneNumber: "+234 802 555 0147",
        location: { state: "Delta", lga: "Ughelli North" },
      },
      store,
    );

    expect(result.status).toBe(200);
    expect(result.body.matchedCitizen).toBe(false);
    expect(result.body.notificationQueued).toBe(false);

    const stored = (await store.listAllReports())[0];
    expect(stored.lga).toBe("Ughelli North");
    expect(stored.locationConfidence).toBe("volunteered");
    expect(stored.citizenPhone).toBe("+234 802 555 0147");
  });

  it("rejects an invalid payload with a 400", async () => {
    const result = await handleVoiceIntake({ callerPhoneNumber: "0800" }, store);
    expect(result.status).toBe(400);
    expect(String(result.body.error)).toContain("transcript");
  });

  it("falls back to the transcript when no description is extracted", async () => {
    const transcript = "A streetlight pole fell across the road near the primary school.";
    await handleVoiceIntake({ transcript, callerPhoneNumber: "08000000001" }, store);
    expect((await store.listAllReports())[0].description).toBe(transcript);
  });

  it("keeps report sync idempotent and matches history by normalized phone", async () => {
    await store.upsertCitizen(registeredCitizen);
    const intake = await handleVoiceIntake(
      {
        transcript: "Refuse has blocked the clinic entrance and patients cannot pass.",
        extractedCategory: "Health",
        callerPhoneNumber: "0800 000 0000",
      },
      store,
    );

    const report = (await store.listAllReports())[0];
    const resync = await handleReportSync(report, store);
    expect(resync.status).toBe(200);
    expect(resync.body.added).toBe(false);
    expect(await store.listAllReports()).toHaveLength(1);

    const listed = await handleListReports("+2348000000000", store);
    const reports = listed.body.reports as { referenceId: string }[];
    expect(reports.map((item) => item.referenceId)).toContain(intake.body.referenceId);
  });

  it("summarizes zone status per LGA from stored reports", async () => {
    const emergency = {
      transcript: "A building collapsed and people are trapped, we need evacuation now.",
      extractedCategory: "Other",
      location: { state: "Delta", lga: "Warri South" },
    };
    await handleVoiceIntake({ ...emergency, callerPhoneNumber: "08011111111" }, store);
    await handleVoiceIntake({ ...emergency, callerPhoneNumber: "08022222222" }, store);

    const summary = await handleZoneSummary(store);
    expect(summary.status).toBe(200);
    const zones = summary.body.zones as { lga: string; status: string; color: string; reportCount: number }[];
    const warriSouth = zones.find((zone) => zone.lga === "Warri South");
    expect(warriSouth).toBeDefined();
    expect(warriSouth?.status).toBe("Critical");
    expect(warriSouth?.color).toBe("red");
    expect(warriSouth?.reportCount).toBe(2);
    expect(String(summary.body.aggregationNote)).toContain("Governance Intelligence Dashboard");
  });
});
