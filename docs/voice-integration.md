# Voice Reporting Integration

This document describes the provider-agnostic voice intake contract for Tarié reports. Voiceflow is the selected platform for this build (see the Voiceflow section), but the endpoint contract is deliberately neutral so the platform can change without touching this codebase.

## Endpoint

`POST /api/reports/voice-intake`

The endpoint calls the same report creation, classification, notification, and LGA zone-input logic used by the in-app report flow. The parsing contract lives in `src/lib/voiceIntakeEndpoint.ts`, the shared report logic lives in `src/lib/reporting.ts`, and the endpoint is mounted on the Vite dev and preview servers by `server/apiPlugin.ts`. The handlers in `server/` are plain functions, so the same routes can be lifted onto any production host without changes.

Authentication: when `VOICE_INTAKE_TOKEN` is set in `.env`, the endpoint requires the same value in the `x-voice-intake-token` request header and rejects everything else with a 401. Leave it unset for open local development.

## Running the Endpoint Locally

Start the app:

```bash
npm run dev
```

The API mounts on the same origin as the app (port 8080). Storage is selected at startup: the shared Supabase project when `SUPABASE_URL` and a key are set in `.env` and the schema has been applied, otherwise the local file `.tarie-data/db.json`. The startup log prints which store is active.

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

## Shared Data Layer (Supabase)

The shared database both products read is a Supabase project. Setup:

1. Run `supabase/schema.sql` once in the Supabase SQL editor (Dashboard, SQL Editor, New query). It creates the tables, indexes, and demo Row Level Security policies.
2. Put `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `.env` (copy `.env.example`). These are the public client values from Project Settings, API.
3. Restart the dev server. The startup log confirms `Using the Supabase store`. If the schema has not been applied yet, the server logs a warning and falls back to the local file store so nothing breaks.

Tables (implemented by `server/supabaseStore.ts`):

- `citizens`: id, name, phone, normalized phone (unique, the cross-channel identity), updated at, plus the full profile as JSON for lossless round-trips.
- `reports`: reference ID (primary key), channel, category, severity, status, state, LGA, ward, normalized phone, created at, plus the full `CitizenReport` as JSON. The plain columns are the queryable subset the dashboard needs for zone aggregation.
- `voice_intake_events`: reference ID, received at, provider metadata (operational log, not a second report store).

The demo policies let the anon key read and file reports, which matches the nature of a public intake channel, and keep reports append only. Before production, move server writes to the `service_role` key (set `SUPABASE_SERVICE_ROLE_KEY` in `.env` directly, never share it in chat or commit it) and drop the anon write policies.

Alignment with the Governance Intelligence Dashboard repo (`state-intelligence-grid`), confirmed against its current code:

- Report categories match its `ReportCategory` union: Infrastructure, Safety, Health, Corruption, Emergency.
- Report statuses match its `ReportStatus` union: New, Under Review, Resolved, Escalated.
- Zone status maps Stable to green, Elevated to yellow, Critical to red (its `ZoneStatus` union).
- The dashboard identifies LGAs by both a slug id (`warri-south`) and a display name (`Warri South`). Reports here store the display name; derive the slug when wiring the dashboard.
- The dashboard currently renders hardcoded mock zone statuses and has no aggregation logic. `GET /api/zones` in this repo is the proposed aggregation shape (7-day rolling window, severity weighted, recency boosted). TODO: confirm and implement the final aggregation contract on the dashboard side before production use.

## Voiceflow (Selected Platform)

Tarié builds the voice channel on Voiceflow. The full call script, repair states, and tone rules live in `docs/voice-conversation-design.md`; this section maps that design onto the Voiceflow canvas and this endpoint.

### What the integration needs

1. A Voiceflow workspace with a new voice Agent. The free Sandbox plan is enough to design the flow and test it in the built-in test tool.
2. A URL Voiceflow can reach for this endpoint. During development, run `npm run dev` and expose it with `ngrok http 8080`; the base URL changes on every ngrok restart, so update the API step when it does. In production, use the deployed API host.
3. A shared secret. Set `VOICE_INTAKE_TOKEN` in `.env` and put the same value in the `x-voice-intake-token` header on the Voiceflow API step. Nothing secret is needed from Voiceflow for this direction of integration.
4. Optional, only if the agent should also be embedded in the app or driven programmatically later: the agent's Dialog API key from its Integrations tab. Keep it in `.env`, never in the repo.
5. Optional telephony for real calls: connect a phone number through Voiceflow's telephony integration (Voiceflow number or Twilio). Web test mode needs none of this.

### Agent variables

Create these variables in the agent:

- `transcript`
- `category`
- `description`
- `caller_phone`
- `state`
- `lga`
- `ward`
- `reference_id`
- `notification_queued`

### Building the flow from the conversation design

1. Start with a Speak step carrying the greeting line from the conversation design doc, verbatim.
2. Capture `category` with a Choice or Intent step covering Infrastructure, Security, Health, Education, and Other. Wire No Match and No Reply to the tier one and tier two repair prompts; after the third failure, follow the doc's fallback and continue with `Other`.
3. Capture `description` with an open-ended Capture step (entire user reply). One clarifying reprompt maximum, per the design doc.
4. Capture `caller_phone` with a Capture step, then read it back for confirmation before continuing. If the caller is calling from a registered number over telephony, the platform's caller ID can prefill this.
5. Location: ask only if the backend will not know it. Simplest flow: always capture `state` and `lga` (and `ward` when offered); the endpoint ignores volunteered location whenever the phone matches a registered citizen and uses the registration instead.
6. Summary confirmation: one Speak step reading category, description, and location back, with a yes/no Choice. On no, route back to the specific field the caller corrects, not to the start.
7. API step (the handoff):
   - Method and URL: `POST {base_url}/api/reports/voice-intake`
   - Headers: `Content-Type: application/json` and `x-voice-intake-token: <the shared secret>`
   - Body:

```json
{
  "transcript": "{transcript}",
  "extractedCategory": "{category}",
  "extractedDescription": "{description}",
  "callerPhoneNumber": "{caller_phone}",
  "location": { "state": "{state}", "lga": "{lga}", "ward": "{ward}" },
  "providerMetadata": { "provider": "voiceflow", "sessionId": "{_session}" }
}
```

   - Response mapping: save `referenceId` to `reference_id` and `notificationQueued` to `notification_queued`. The agent must never invent its own reference number.
8. Closing Speak step: read `reference_id` in chunks (letters, then digit groups) exactly as scripted in the conversation design doc. When `notification_queued` is true, add the line telling the caller a confirmation is waiting in their Tarié app. Handle the API step's failure port with the doc's graceful failure line instead of silence.

### Testing end to end

1. `npm run dev`, then `ngrok http 8080` and copy the https URL into the API step.
2. Run the agent in the Voiceflow test tool and complete a report.
3. Confirm the response reference ID is read back, then open the app as the registered citizen: the report appears in Report history with the Filed by phone badge and a receipt notification, within one sync cycle.

## Other Providers (Portable Contract)

The endpoint stays provider agnostic, so switching costs no code changes:

- Retell AI: expose a custom function tool such as `submit_tarie_report` whose implementation posts the same body to this endpoint; the agent reads back the returned reference ID.
- Yellow.ai: use a webhook or API action step after entity capture and map its bot variables into the same request body. Its enterprise controls make it a candidate for a later scale stage.

## Privacy Notes

- The voice provider should only collect the fields needed to file a report.
- The report database remains the system of record.
- Provider metadata should be operational, not a second report store.
- Configure retention, redaction, and access controls in the chosen provider before production use.
