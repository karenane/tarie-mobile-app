# Voice Reporting Integration

This document describes the provider-agnostic voice intake contract for Tarié reports.

## Endpoint

`POST /api/reports/voice-intake`

The endpoint calls the same report creation, classification, notification, and LGA zone-input logic used by the in-app report flow. The parsing contract lives in `src/lib/voiceIntakeEndpoint.ts`, the shared report logic lives in `src/lib/reporting.ts`, and the endpoint is mounted on the Vite dev and preview servers by `server/apiPlugin.ts`. The handlers in `server/` are plain functions, so the same routes can be lifted onto any production host without changes.

## Running the Endpoint Locally

Start the app:

```bash
npm run dev
```

The API mounts on the same origin as the app (port 8080). Reports are persisted to `.tarie-data/db.json`, a local stand-in for the future shared database.

Example call:

```bash
curl -X POST http://localhost:8080/api/reports/voice-intake \
  -H "Content-Type: application/json" \
  -d '{
    "transcript": "The drainage has been blocked for over a week and children cannot get to school safely.",
    "extractedCategory": "Infrastructure",
    "extractedDescription": "Blocked drainage for over a week. Children cannot get to school safely.",
    "callerPhoneNumber": "+234 800 000 0000",
    "providerMetadata": { "provider": "curl", "callId": "local-test" }
  }'
```

If the caller phone number matches a registered citizen, the response reports `"matchedCitizen": true` and the app pulls the report into that citizen's history with the same receipt notification, within one sync cycle.

To let a hosted voice platform reach a local machine during development, expose the port with a tunnel such as ngrok (`ngrok http 8080`) or cloudflared, and use the tunnel URL as the endpoint base. Do this only with test data.

### Supporting Routes

The same plugin mounts the routes the app uses for cross-channel sync. A voice platform only ever needs `POST /api/reports/voice-intake`.

- `POST /api/citizens/sync` upserts a registered citizen profile so phone matching works.
- `POST /api/reports/sync` stores an app-channel report (idempotent by reference ID).
- `GET /api/reports?phone=...` returns all reports for a normalized phone number.
- `GET /api/zones` returns the stand-in per-LGA zone aggregation (see below).

There is also a gated in-app preview at `/voice-demo?voicePreview=true` that plays the scripted call from `docs/voice-conversation-design.md` and submits to this endpoint.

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

All of the above is implemented by `server/voiceIntakeHandler.ts` against the local store, with the receipt notification queued by the app when it syncs the report down.

## Future Shared Data Layer

`.tarie-data/db.json` stands in for the shared database both products will eventually read. When that database is created (for example a Supabase project), map the store one to one:

- `citizens`: id, name, normalized phone, country, state, lga, ward, joined date, updated at.
- `reports`: every `CitizenReport` field from `src/types/index.ts`, including reference ID, channel, transcript, category, severity, status, state, LGA, ward, location confidence, classification reason, created and updated timestamps, and the `zoneInput` fields.
- `voice_intake_events`: reference ID, received at, provider metadata (operational log, not a second report store).

Alignment with the Governance Intelligence Dashboard repo (`state-intelligence-grid`), confirmed against its current code:

- Report categories match its `ReportCategory` union: Infrastructure, Safety, Health, Corruption, Emergency.
- Report statuses match its `ReportStatus` union: New, Under Review, Resolved, Escalated.
- Zone status maps Stable to green, Elevated to yellow, Critical to red (its `ZoneStatus` union).
- The dashboard identifies LGAs by both a slug id (`warri-south`) and a display name (`Warri South`). Reports here store the display name; derive the slug when wiring the dashboard.
- The dashboard currently renders hardcoded mock zone statuses and has no aggregation logic. `GET /api/zones` in this repo is the proposed aggregation shape (7-day rolling window, severity weighted, recency boosted). TODO: confirm and implement the final aggregation contract on the dashboard side before production use.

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
