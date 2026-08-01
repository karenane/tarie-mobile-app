import { createReportFromVoice, estimateLgaZoneStatus } from "../src/lib/reporting";
import { normalizeVoiceIntakePayload } from "../src/lib/voiceIntakeEndpoint";
import type { TarieStore } from "./store";

export interface JsonResult {
  status: number;
  body: Record<string, unknown>;
}

// Provider-agnostic voice intake. Voiceflow, Retell AI, and Yellow.ai all post
// the same payload shape here (see docs/voice-integration.md). This handler is
// the single voice entry point and reuses the exact classification, reference
// ID, and zone-input logic used by the in-app report flow.
export async function handleVoiceIntake(rawPayload: unknown, store: TarieStore): Promise<JsonResult> {
  let payload;
  try {
    payload = normalizeVoiceIntakePayload(rawPayload);
  } catch (error) {
    return {
      status: 400,
      body: { error: error instanceof Error ? error.message : "Invalid voice intake payload." },
    };
  }

  const matchedCitizen = await store.findCitizenByPhone(payload.callerPhoneNumber);
  const existingReports = await store.listAllReports();
  const report = createReportFromVoice(payload, matchedCitizen, existingReports);

  // Store the report with provider metadata including urgency and zone info
  await store.addReport(report, payload.providerMetadata);

  // Real-time zone signal: urgent reports trigger immediate recalculation
  // The zone status will be reflected on the next /api/zones call,
  // which is the same data source driving the dashboard's heartbeat indicators.
  const updatedZoneStatus = estimateLgaZoneStatus(
    [report, ...existingReports],
    report.state,
    report.lga,
  );

  // The receipt notification itself is queued by the app when it syncs this
  // report down; the flag tells the voice agent whether that will happen.
  return {
    status: 200,
    body: {
      referenceId: report.referenceId,
      matchedCitizen: Boolean(matchedCitizen),
      category: report.category,
      severity: report.severity,
      estimatedLgaZoneStatus: report.estimatedLgaZoneStatus,
      urgencyFlag: report.urgencyFlag ?? false,
      zoneStatusAtTimeOfReport: report.zoneStatusAtTimeOfReport ?? report.estimatedLgaZoneStatus,
      notificationQueued: Boolean(matchedCitizen),
    },
  };
}
