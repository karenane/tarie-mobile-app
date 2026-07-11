# Voice Reporting Integration

This document describes the provider-agnostic voice intake contract for Tarié reports.

## Endpoint

`POST /api/reports/voice-intake`

The endpoint should call the same report creation, classification, notification, and LGA zone-input logic used by the in-app report flow. The current mobile repo is a Vite client app, so the reusable parsing contract lives in `src/lib/voiceIntakeEndpoint.ts` and the shared report logic lives in `src/lib/reporting.ts`. A production backend should mount that logic at this path.

## Request Body

```json
{
  "transcript": "Caller says the bridge railings near the school are broken and children are at risk.",
  "extractedCategory": "Infrastructure",
  "extractedDescription": "Bridge railings near the school are broken and children are at risk.",
  "callerPhoneNumber": "+234 800 000 0000",
  "location": {
    "state": "Delta",
    "lga": "Warri South",
    "ward": "Ward 3"
  },
  "providerMetadata": {
    "provider": "voiceflow",
    "callId": "optional-provider-call-id"
  }
}
```

## Response Body

```json
{
  "referenceId": "TRV-260711-AB12",
  "matchedCitizen": true,
  "category": "Infrastructure",
  "severity": "medium",
  "estimatedLgaZoneStatus": "Elevated",
  "notificationQueued": true
}
```

## Required Backend Behavior

- Match the caller to an existing citizen by normalized phone number.
- Prefer the citizen registration location when a match exists.
- Use volunteered voice location only when no registered match is found.
- Store `channel: "voice"` on the report.
- Store transcript, extracted description, selected or extracted category, category after validation, severity, state, LGA, ward, timestamp, and reference ID.
- Trigger the same direct receipt notification used by in-app reports.
- Store the zone input fields needed by the Governance Intelligence Dashboard: state, LGA, category, severity, channel, and submitted timestamp.
- Keep final LGA zone aggregation in the dashboard or shared backend data layer once that contract is confirmed.

## Voiceflow

Use an API or Custom Action step after the voice flow has collected enough structured fields.

Recommended Voiceflow variables:

- `transcript`
- `category`
- `description`
- `caller_phone`
- `state`
- `lga`
- `ward`
- `call_id`

Send those variables to `POST /api/reports/voice-intake`. Treat the response `referenceId` as the final confirmation value to read back to the caller.

## Retell AI

Use a custom function tool call named something like `submit_tarie_report`.

Suggested function arguments:

- `transcript`
- `extractedCategory`
- `extractedDescription`
- `callerPhoneNumber`
- `location`

The function implementation should call `POST /api/reports/voice-intake`. The agent should not create its own reference ID. It should read back the reference ID returned by Tarié.

## Yellow.ai

Use a webhook or API action step after entity capture.

Suggested bot variables:

- `voice.transcript`
- `report.category`
- `report.description`
- `user.phone`
- `report.location.state`
- `report.location.lga`
- `report.location.ward`
- `session.id`

Map those variables into the endpoint request body. Use the response values for the closing confirmation and any follow-up SMS or WhatsApp message.

## Privacy Notes

- The voice provider should only collect the fields needed to file a report.
- The report database remains the system of record.
- Provider metadata should be operational, not a second report store.
- Configure retention, redaction, and access controls in the chosen provider before production use.
