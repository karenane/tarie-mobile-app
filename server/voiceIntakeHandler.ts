import { createReportFromVoice } from "../src/lib/reporting";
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
  const report = createReportFromVoice(payload, matchedCitizen, await store.listAllReports());
  await store.addReport(report, payload.providerMetadata);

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
      notificationQueued: Boolean(matchedCitizen),
    },
  };
}
