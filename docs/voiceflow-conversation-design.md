# Voiceflow Conversation Architecture — Tarié Voice Reporting

> **Batch 4 Design Brief**: This document defines the conversation design and AI architecture for the Tarié voice reporting system built inside Voiceflow. It is a design specification, not a code template. Real wiring happens in Voiceflow's no-code canvas with API blocks, not in application source.

---

## 1. Architecture Overview

### 1.1 Orchestration Model

Voiceflow owns **dialogue management and cross-turn state**. It routes each recognized utterance to:

1. **Spitch STT** (speech-to-text) — per selected language
2. **BYO LLM provider** via Voiceflow API block — intent recognition, entity extraction, response generation
3. **Spitch TTS** (text-to-speech) — same language as input
4. **Voiceflow runtime** — manages state, flows, and next prompt

### 1.2 Media Flow Per Language

| Language        | Provider              | STT | TTS | Notes                                              |
|-----------------|-----------------------|-----|-----|----------------------------------------------------|
| English         | Standard LLM provider | ✓   | ✓   | Solid coverage                                     |
| Nigerian Pidgin | Spitch API            | TBD | TBD | **CONFIRM with Spitch before launch** — mid-rollout|
| Yoruba          | Spitch API            | ✓   | ✓   | Live                                              |
| Igbo            | Spitch API            | ✓   | ✓   | Live                                              |
| Hausa           | Spitch API            | ✓   | ✓   | Live                                              |
| Ijaw            | Guided fallback only  | ✗   | ✓   | No commercial STT; keyword-anchored closed-form flow |

### 1.3 Spitch API Reference

```
POST https://api.spitch.app/v1/transcriptions
  Headers: Authorization: Bearer {SPITCH_API_KEY}
  Body (multipart/form-data):
    - content: audio file or UUID
    - language: ISO 639 code (e.g., "yo", "ig", "ha", "en")

POST https://api.spitch.app/v1/speech
  Headers: Authorization: Bearer {SPITCH_API_KEY}, Content-Type: application/json
  Body:
    - text: string (required)
    - voice: voice ID (required, from Voices page)
    - language: ISO 639 code (optional)
    - speed: 0.7–1.2 (optional, default 1.0)
    - format: mp3|wav|ogg_opus|webm_opus|mulaw|alaw|flac|pcm_s16le
```

### 1.4 Voiceflow API Integration

Use Voiceflow Conversations API (Dialog Manager) for full control:

```
POST https://general-runtime.voiceflow.com/v4/interact
  Headers: Authorization: Bearer {VF_API_KEY}
  Body:
    - action: { type: "text", payload: "<transcript>" }
    - variables: { ...session context... }
    - config: { userTimezone: "<tz>" }
```

The `/interact` endpoint returns an array of traces (SpeakTrace for TTS text, AudioTrace for pre-recorded audio, GoToTrace for flow jumps, etc.).

### 1.5 Session State Management

Voiceflow maintains state per `userID`. Map session to citizen:

```
userID = "citizen-{phone_number}" // e.g., "citizen-2348000000000"
```

Key session variables:
- `call_type` — "daily" | "civic" | "security" | "emergency"
- `language` — ISO 639 code + regional variant (e.g., "pcm" for Nigerian Pidgin)
- `voice_name` — assistant name preference from profile
- `zone_status` — "Stable" | "Elevated" | "Critical"
- `urgency_flag` — boolean, set by safety check
- `transcript` — array of {speaker, text, timestamp}
- `live_category` — auto-detected category string
- `live_description` — description text
- `live_location` — {state, lga, ward} or {raw}
- `report_reference_id` — after submission
- `ijaw_review` — boolean, forces human review flag

---

## 2. Call Types & Opening Behavior

All call types route through the same Voiceflow engine but diverge at the opening prompt and turn pacing.

### 2.1 Daily Report (Default)

**Opening prompt:**
> "Hi, this is {voice_name}. What would you like to report today?"

Open-ended capture. Tarié listens, then classifies. If nothing after 6 seconds:
> "Just say what's on your mind — any issue at all, and I'll help sort it out."

### 2.2 Civic Awareness

**Opening prompt:**
> "Hello, you've reached Tarié civic information. What can I help you with?"

**Intent detection** runs immediately via LLM API block:
- If classified as `question` → branch to **Q&A/lookup flow**
  - "I can help answer questions about local projects, budgets, or services. What would you like to know?"
- If classified as `report` → fall through to normal report flow

The Q&A/lookup flow uses a knowledge base block or external LLM call to surface information, then offers to convert to a report if relevant.

### 2.3 Security Situation

**Opening prompt:**
> "Security check. Is anyone in danger right now?"

Only one path:
- **Yes** → skip all category/description steps → set urgency flag → go straight to location confirmation → summary → submit
- **No / not in danger** → continue to short version of normal flow with tighter pacing

Shorter turns, tighter prompts, fewer clarifying questions.

### 2.4 Emergency

**Opening prompt:**
> "Emergency line. What's happening?"

Only one clarifying question:
> "Where is this — state and local government area?"

Then:
1. Set urgency flag immediately
2. Auto-advance to confirmation screen
3. Do **not** wait for citizen to say "I'm done"

---

## 3. Safety-Check Branch

### 3.1 Activation Triggers

Safety check runs at the start of every call. Activate if **any** condition is true:

1. Citizen's registered zone status is **Red/Critical** (`zone_status` variable)
2. First user utterance contains any urgency keyword:
   - `collapse`, `fire`, `flood`, `gunshot`, `casualty`, `attack`, `outbreak`
   - Equivalents in each supported language

### 3.2 Urgency Keyword Sets by Language

```
English: collapse, fire, flood, gunshot, casualty, attack, outbreak, emergency, urgent, help
Yoruba:  dẹ̣sẹ̀, ina, omi, ọ̀pọ̃, ọmọnì, idíjọ, àwọn, 3rd: ti, n pa ẹlẹ́pọ̀, kí ẹ kó ọ̀nà
Igbo:    kpụsịa, oké, mmiri, ntọala, nwaanyi, nwere, nweta, mmadụ, ọ bụla
Hausa:   noma, haske, wata, kuma, lokuta, amfani, kafin, daji, fit da
Pidgin:  broke, fire, flood, gun, shoot, kill, blood, die, urgent, bad thing
Ijaw:    (see dedicated section below)
```

### 3.3 Safety Check Flow

```
IF urgency_keyword_detected OR zone_status === "Critical":
  SAY "Is anyone in danger right now?"
  IF user says YES:
    SET urgency_flag = true
    SKIP to confirmation
    GOTO confirmation_screen
  IF user says NO:
    Continue normal flow, but keep urgency_flag in memory
```

If a safety check triggers mid-conversation (e.g., user mentions "fire" during description), Tarié interrupts:
> "I'm flagging this as urgent. Let me get your location quickly."

Then jumps to confirmation with urgency flag set.

---

## 4. Turn-Leading Logic

### 4.1 Open-Leading Mode

If the citizen opens with a self-introduction or substantive report (≥ 3 seconds of uninterrupted speech detected), Tarié lets them lead.

```
IF first_utterance_length > 3s AND classified_as_report:
  SET turn_leading = "open"
  Let user continue speaking
  Detect natural pauses / end of thought
  THEN respond
```

Voice memo style: user talks, Tarié listens, then responds.

### 4.2 Guided Mode

If the citizen:
- Goes quiet after the opening prompt (no response within ~5s)
- OR selects a non-English language (confidence in open-ended NLU is lower)

Switch to guided mode:

```
Example guided exchange:
Tarié: "Okay, let's go step by step. First — what type of issue is this?
       Is it about roads, water, health, school, or safety?"
Citizen: "Water"
Tarié: "Got it — a water issue. Where is this happening?"
Citizen: "Ekpan"
Tarié: "Ekpan, right? And your local government area?"
Citizen: "Okpe"
Tarié: "So the water problem is in Ekpan, Okpe LGA, is that right?"
```

Key behaviors in guided mode:
- One short question at a time
- Confirm each answer before the next
- Use plain words over formal ones
- Never assume lower capability — fluent speakers can skip ahead ("Actually, let me just tell you the whole thing...")

### 4.3 Transition Between Modes

- Any time user gives a long, coherent, on-topic response in guided mode → offer return to open mode
- Tarié: "That's helpful. Feel free to tell me more, or I can move on to the next question."

---

## 5. Barge-In & Silence as Dialogue Behavior

### 5.1 Barge-In

User must be able to interrupt Tarié mid-sentence. Voice layer implementation:

- Stream audio into a lightweight energy detector alongside STT
- When spike detected while Tarié is speaking → immediately cancel TTS playback, stop orb Speaking animation, switch to Listening
- Resume conversation flow with the user's new utterance as the input

In Voiceflow: use `Event` triggers for interruption events, route to appropriate flow node.

### 5.2 Silence Handling

- **During Listening**:
  - No input for ~4–5s → gentle prompt: "Still there? Take your time."
  - If still silent for another ~10s → graceful close: "I'll end the call now. You can call back when you're ready."

- **During Speaking**:
  - If TTS is active but no user audio detected → wait for completion
  - If TTS ends and no user response within ~5s → gentle nudge

Silence detection runs client-side in the voice layer; the timeout triggers are sent to Voiceflow as event types.

### 5.3 Low Confidence Transcription

If Spitch returns confidence < 0.4 (or Voiceflow LLM intent classifier returns low confidence):

```
Tarié: "[I'm not sure I understood that clearly.] Can you say it again?"
```

Never silent guess. Never silent discard. Always prompt for clarification or confirmation.

---

## 6. Tone & Language Guidelines

### 6.1 General Tone

- **Unhurried**: slower than typical call-center pace
- **Warm**: use "Hi" not "Hello, this is the Nigerian civic reporting system"
- **Plain words**: "roads" not "infrastructure"; "water problems" not "municipal water supply issues"

### 6.2 Guided Mode Template

```
Tarié: "OK, let's go one thing at a time."
Tarié: "What's the main thing you want to tell me about?"
Tarié: "Got it — [echo back]. And where is this?"
Tarié: "So to make sure I got that right: [full summary]. Is that correct?"
```

### 6.3 Stress Considerations

- Acknowledge stress explicitly: "This sounds serious. Let's make sure we get this right."
- For safety/emergency calls: "I'm marking this as urgent. Help is on the way."

---

## 7. Ijaw Fallback Flow

Ijaw has no commercial STT provider. Build this as a dedicated Voiceflow flow.

### 7.1 Flow Trigger

Language selector detects `ijaw` → route to `Ijaw_Fallback` flow instead of normal NLU flow.

### 7.2 Opening Prompt

> "Ijaw support is still growing — I'll ask a few simple questions to make sure I get this right."

### 7.3 Keyword-Anchored Question Sequence

All questions are single-digit-multiple-choice or yes/no, matched against a small hand-built keyword set.

```
Q1: "Is this about roads, water, health, school, or safety?"
  Keywords:
    - roads: "n̄ ọ̀tá", "nkàm", "gbí", "kpó"
    - water: "omi", "n̄ wó", "dí omi"
    - health: "iṣẹ̀lẹ", "ìwò", "àwọn ọmọ"
    - school: "ilésè", "ẹ̀kó", "àwọn ọ̀mọ"
    - safety: "íwò", "íkò", "áti èbò"
  IF match → set live_category
  IF no match → "Let me list them again: roads, water, health, school, or safety. Which one?"

Q2: "Where is this happening? Tell me the place name."
    Keywords (common LGAs/places):
    - Bayelsa: "Yenagoa", "Ondo", "Brass", "Ekeremor", "Sagbama"
    - Rivers: "Port Harcourt", "Obio-Akpor", "Eleme", "Ikwerre"
    - Cross River: "Calabar", "Ogoja", "Ikom"
    - Delta: "Warri", "Asaba", "Sapele", "Effurun"
    ... plus free-text capture for any unlisted place

Q3: "Please describe the problem in your own words."
    Free-text capture (human will transcribe later)

Q4: "Does anyone need help right now?"
    yes/no
    IF yes → set urgency_flag = true, add to human review queue
```

### 7.4 Human Review Flagging

Every Ijaw report sets `ijaw_review = true` in Voiceflow variables, and the backend surfaces these for human transcription and escalation.

### 7.5 Consent for Audio Retention

> "Your voice recording will be saved to help us improve Ijaw support later. It will only be used by Tarié for transcription and training. Is that OK?"

- Yes → flag `ijaw_audio_consent = true`, save to secure storage
- No → flag `ijaw_audio_consent = false`, discard raw audio after STT attempt

### 7.6 Ijaw Keyword Set (Version 1 — Hand-Built)

Compiled from community consultation. **This is a living list — expand via human review feedback loop.**

```
// Roads / Infrastructure
roads: ["ọ̀tá", "nkàm", "gbí", "kpó", "ọ̀tá-ẹ̀bọ", "bíhí", "ìpá"]

// Water
water: ["omi", "n̄ wó", "dí omi", "ọ̀sì", "wó-omi", "gbí-omi"]

// Health
health: ["iṣ�lẹ", "Ìwò", "àwọn ọmọ", "ìwò-àṣẹ", "ọmọnì", "kpúrọ̀"]

// School / Education
school: ["ilésè", "ẹ̀kó", "àwọn ọ̀mọ", "ilésì", "ẹ̀kọ́", "akọ́láwo̩"]

// Safety / Security
safety: ["íwò", "íkò", "áti èbò", "n̄ kpá", "dó̩wó", "gbanilà"]

// Emergency keywords
emergency: ["iná", "omi tó ń bù", "gbà", "kpa", "3rd: ti", "n pa ẹlẹ́pọ̀"]
```

---

## 8. Confirmation / Summary Screen

### 8.1 Trigger

Reached after:
- Category identified
- Description collected
- Location confirmed
- All call types reach this point

### 8.2 Content

Voice:
> "Here's what I've captured:"
> "Category: {live_category}"
> "Location: {live_location}"
> "What you said: {full_transcript}"
> "This is marked as {urgent / normal} priority."

Options (spoken):
> "You can say 'submit' to send it now, or 'add more' if you have something else to include."

### 8.3 Category Editing

> "If the category is wrong, say 'change category' and tell me which one."

Citizen can cycle through categories by voice. If non-English, switch to guided category selection (keyword matching).

### 8.4 Transcript Editing

> "Want to add anything to what you said? Just tell me, and I'll include it."

In guided mode: offer quick yes/no first, then short text capture.

### 8.5 Urgency Flag Display

If `urgency_flag = true`:
> "This is flagged as urgent. Local officials will see it first."

If triggered by safety check:
> "I flagged this as urgent because it sounds time-sensitive."

---

## 9. Closing Sequence

**Identical across all call types:**

```
Tarié: "Is there anything else you'd like to add?"
[wait for response]

Tarié: "Here's a quick summary of what I'm sending:
       Category: {category}
       Location: {lga}
       Reference ID: {reference_id}
       Priority: {urgent/normal}"

Tarié: "Thank you for calling in."
[end call]
```

After TTS end:
- End call gracefully
- Trigger sync with backend (report already submitted during confirmation)
- Send notification receipt to citizen's app (if registered)

---

## 10. State Machine Diagram

```
                    ┌───────┐
                    │ Start │
                    └──┬────┘
                       │
                ┌──────▼──────┐
                │  Greeting   │◄─── if language != English
                │  + Safety   │     or no response > 5s
                │  Check      │
                └──┬───────┬──┘
                   │       │
      Urgency yes  │       │ Urgency no / normal
          ┌────────▼─┐    │
          │Safety Q  │    │
          │"In danger"│   │
          └──┬───────┘    │
             │ Yes        │
        ┌────▼──────────┐ │
        │Auto-Confirm   │ │
        │(skip to end)  │ │
        └────┬──────────┘ │
             │            │
        ┌────▼────────┐   │
        │  Capture    │   │
        │  Flow       │   │
        │  (guided or │   │
        │   open)     │   │
        └────┬────────┘   │
             │            │
        ┌────▼───────────┴────────────────┐
        │  Confirmation / Summary Screen   │
        │  - Category (editable)           │
        │  - Location (auto-filled)        │
        │  - Transcript (editable)         │
        │  - Urgency flag shown            │
        │  Options: "Submit" or "Add more" │
        └────┬──────────┬──────────────────┘
             │          │
      Submit  │          │ Add more
         ┌────▼──────┐   │
         │Submit API │   │
         │call       │   │
         └────┬──────┘   │
              │          │
         ┌────▼──────────▼┐
         │  Submitted       │
         │  - Reference ID │
         │  - Next steps   │
         │  - Ongoing link │
         └────┬─────────────┘
              │
         ┌────▼──────┐
         │ Closing   │
         │ Sequence  │
         └───────────┘
```

**Error / Edge Case States:**

- **Mic denied** → calm inline message + retry button (never frozen state)
- **Connection dropped** during call → "The connection was lost. I didn't catch that. Let's try again." + retry
- **STT failure** (low confidence) → "I didn't catch that clearly. Can you say it again?" + repeat question
- **TTS failure** → fall back to text display with visual indicator

---

## 11. Voiceflow Implementation Notes

### 11.1 API Block Configuration

For LLM calls via API block:

**Input Variables:**
- `{transcript}` — current user utterance
- `{language}` — selected language code
- `{call_type}` — daily/civic/security/emergency
- `{zone_status}` — current LGA zone status

**Output Variables (mapped from LLM response):**
- `{intent}` — classified intent
- `{extracted_category}` — auto-detected category
- `{entities.location}` — extracted location entities
- `{entities.description_key}` — key description phrases
- `{confidence}` — NLU confidence score
- `{response_text}` — generated response text

### 11.2 Function Block: Intent Classification

```
System: You are a civic report classifier for Nigerian local government issues.

Classify the following user utterance into exactly one intent and extract entities.

Supported intents:
- report_new (user wants to file a new report)
- question_ask (user has a question about civic info)
- report_continue (user is continuing an existing report)
- safety_concern (user mentions immediate danger)
- barge_in (user is interrupting)

Output JSON: { intent: "...", confidence: 0.0-1.0, entities: {...} }
```

### 11.3 Event Triggers

Set up Voiceflow events for cross-flow triggers:

| Event Name         | Trigger Condition                          | Target Flow                |
|--------------------|-------------------------------------------|---------------------------|
| `BARGE_IN_DETECTED`| Mic spike during TTS                      | Current flow → Listening  |
| `SILENCE_TIMEOUT`  | No audio > 5s during listening            | Gentle prompt sub-flow    |
| `URGENCY_DETECTED` | Keyword match in any turn                 | Safety check branch       |
| `LOW_CONFIDENCE`   | STT confidence < 0.4                      | Clarification prompt      |
| `CONNECTION_LOST`  | Audio stream error                        | Error retry flow          |
| `MIC_BLOCKED`      | Permission denied                         | Permission guidance       |
| `IJAW_LANGUAGE`    | Language set to Ijaw                      | Ijaw Fallback flow        |

### 11.4 Variable Persistence

Session variables that persist across the call:

```
call_type           // set at call start
language            // from profile or selection
voice_name          // from profile (e.g., "Tarié", "Ada", "Efe")
zone_status         // fetched from server at call start
live_category       // auto-detected or selected
live_description    // user's description
live_location       // {state, lga, ward} or {raw}
transcript          // full conversation log
urgency_flag        // boolean
ijaw_review         // boolean, requires human transcription
ijaw_audio_consent  // boolean, audio retention consent
report_reference_id // set after submission
```

### 11.5 Ijaw Fallback Flow Structure

```
Ijaw_Language_Entry
  ↓
Say: "Ijaw support is still growing — I'll ask a few simple questions..."
  ↓
Ask: {IJAW_Q1_CATEGORIES} → set live_category
  ↓
Ask: {IJAW_Q2_LOCATION} → set live_location (or {raw} if unlisted)
  ↓
Ask: {IJAW_Q3_DESCRIPTION} → capture description text
  ↓
Ask: {IJAW_Q4_DANGER} → yes/no → if yes, set urgency_flag + human_review
  ↓
Ask: {IJAW_CONSENT_AUDIO} → yes/no → set ijaw_audio_consent
  ↓
Goto: Confirmation_Summary (shared flow)
```

### 11.6 Emergency Call Flow Structure

```
Emergency_Entry
  ↓
Say: "Emergency line. What's happening?"
Listen
  ↓
Classify + Extract entities (1-turn max)
Set urgency_flag = true
  ↓
IF not enough location info:
  Ask: "Which state and local government area?"
  Capture location
  ↓
Goto: Confirmation_Summary (urgency pre-set)
```

### 11.7 Security Situation Flow Structure

```
Security_Entry
  ↓
Say: "Security check. Is anyone in danger right now?"
  ↓
IF yes → set urgency_flag, skip to location confirmation
IF no → enter abbreviated guided flow (3 questions max)
  ↓
Goto: Confirmation_Summary
```

### 11.8 Confirmation Screen Voiceflow Nodes

```
Confirmation_Summary
  ↓
Speak: "Here's what I've captured:"
Speak: "Category: {live_category}"
Speak: "Location: {live_location}"
Speak: "What you said: {transcript}"
Speak: "Priority: {if urgency_flag then 'urgent' else 'normal'}"
  ↓
Choice Block: "Say 'submit' or 'add more'"
  ├── submit → Submit_Report
  └── add more → back to appropriate capture step (e.g., description)
```

### 11.9 Submitted State Nodes

```
Submit_Report
  ↓
Call API: POST /api/reports (submit report with collected data)
  ↓
Speak: "Your report has been received."
Speak: "Reference ID: {report_reference_id}"
Speak: "Your report has been sent to the {lga_name} office."
  ↓
Choice Block: "Would you like to view this in Ongoing? Or file another report?"
  ├── view → Link to Ongoing tab
  └── another → Reset and back to Start
  ↓
Closing Sequence (all paths):
  Speak: "Is there anything else you'd like to add?"
  Capture response
  Speak: "Here's a quick summary..."
  Speak: "Thank you for calling in."
  End call
```

---

## 12. Handoff to Client-Side Voice Layer (Batch 2+ integration)

The mobile app's VoiceDemoPage (already built in Batch 2) provides:
- Orb animation states synced to Voiceflow states
- Transcript card with progressive reveal
- Mic permission handling
- Silence detection prompts
- Barge-in via energy spike detection

The Voiceflow runtime sends state transitions via:
- `/interact` response traces → client maps to orb state
- `/state` endpoint polling → client reads variables for transcript sync
- Event emissions → client triggers barge-in detection

### Mapping Voiceflow States → Orb States

| Voiceflow Flow Node     | Orb State  | Client Action                          |
|--------------------------|------------|----------------------------------------|
| Greeting, Capture        | listening  | Start mic, listen for input            |
| LLM API block running    | thinking   | Show thinking ring, no idle timeout    |
| TTS playback             | speaking   | Drive pulse from TTS amplitude         |
| Waiting / Ijaw fallback  | idle       | Gentle breathing, soft gold rim        |
| Safety check branch      | idle       | Same, but urgency flag highlighted     |
| Confirmation screen      | idle       | No animation, static icon              |
| Submission in progress   | thinking   | Rotating ring continues                |
| Submitted                | idle       | Breathing pulse, checkmark appears     |
| Error / retry            | idle       | Soft red outline, retry button visible |

---

## 13. Open Questions for Pre-Launch

1. **Spitch Nigerian Pidgin**: Confirm current coverage and language codes before launch — described as "mid-rollout"
2. **Ijaw keyword expansion**: Plan community review cycle for hand-built keyword set v1
3. **Energy-based barge-in**: Does client-side energy detection meet latency targets (< 200ms detection)?
4. **Fallback to phone number matching**: How does the system behave when no profile is linked?
5. **Knowledge base for civic awareness Q&A**: What data source feeds the lookup flow?
