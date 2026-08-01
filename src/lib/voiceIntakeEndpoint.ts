import type { VoiceIntakePayload, LgaZoneStatus } from "@/types";

export const VOICE_INTAKE_ENDPOINT = "/api/reports/voice-intake";

export async function parseVoiceIntakeRequest(request: Request): Promise<VoiceIntakePayload> {
  if (request.method !== "POST") {
    throw new Error("Voice intake requires POST.");
  }

  const payload = await request.json();
  return normalizeVoiceIntakePayload(payload);
}

export function normalizeVoiceIntakePayload(payload: unknown): VoiceIntakePayload {
  if (!payload || typeof payload !== "object") {
    throw new Error("Voice intake payload must be an object.");
  }
  const value = payload as Record<string, unknown>;
  const transcript = stringValue(value.transcript);
  const callerPhoneNumber = stringValue(value.callerPhoneNumber ?? value.caller_phone_number ?? value.phone);

  if (!transcript) throw new Error("Voice intake payload requires transcript.");
  if (!callerPhoneNumber) throw new Error("Voice intake payload requires callerPhoneNumber.");

  const location = typeof value.location === "object" && value.location !== null
    ? value.location as Record<string, unknown>
    : {};

  return {
    transcript,
    extractedCategory: stringValue(value.extractedCategory ?? value.extracted_category),
    extractedDescription: stringValue(value.extractedDescription ?? value.extracted_description),
    callerPhoneNumber,
    location: {
      state: stringValue(location.state),
      lga: stringValue(location.lga ?? location.LGA),
      ward: stringValue(location.ward),
    },
    providerMetadata: typeof value.providerMetadata === "object" && value.providerMetadata !== null
      ? value.providerMetadata as Record<string, unknown>
      : undefined,
    languageCode: stringValue(value.languageCode ?? value.language_code ?? ""),
    zoneStatusAtCallStart: stringValue(value.zoneStatusAtCallStart ?? value.zone_status_at_call_start ?? "") as LgaZoneStatus | undefined,
    urgencyFlag: typeof value.urgencyFlag === "boolean" ? value.urgencyFlag : undefined,
  };
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}
