# Tarié Voice Reporting Conversation Design

## Design Goal

Let a citizen file a civic report by phone with the same outcome as the in-app Report Anything flow: one report record, one category, one severity tag, one reference ID, one direct confirmation notification, and one history item visible in the app when the caller phone number matches their registration.

## Voice and Tone

- Calm, neutral, and steady.
- Use an intake officer register, not a cheerful chatbot register.
- Keep turns short.
- Avoid guessing when speech is unclear.
- Confirm only the information needed to file the report.
- Do not promise resolution. Confirm receipt and routing.

## Opening

Agent:
"Hello, you have reached Tarié report intake. I can help you file a civic report for infrastructure, security, health, education, or another local issue. Are you calling to file a report?"

Expected caller intents:

- Yes, file a report.
- No, wrong number or another need.
- Unsure.

If yes:
"Thank you. I will ask a few short questions, then give you a reference ID."

If no:
"Understood. This line is for filing Tarié civic reports. Please use the Tarié app for other account needs."

If unsure:
"I can help record a local issue and send it to the Tarié reporting system. Would you like to do that now?"

## Turn-by-Turn Intake Flow

### 1. Category

Agent:
"What type of issue are you reporting: infrastructure, security, health, education, or something else?"

Capture:

- Raw caller words.
- Normalized intake category.

If the caller gives the issue instead of a category, infer a tentative category and continue.

Agent:
"I heard this as a [category] report. Please tell me what happened."

### 2. Description

Agent:
"Please describe the issue in one or two sentences. Include what happened and who is affected."

Capture:

- Full transcript span.
- Short extracted description.

If the caller gives too little detail:
"I need a little more detail to file this clearly. What happened, and who is affected?"

### 3. Location

Agent:
"I will try to match this call to your Tarié registration using your phone number. If the issue is not in your registered LGA, please tell me the state and LGA."

Capture:

- Caller phone number from telephony metadata.
- Volunteered state, LGA, and ward if provided.

If a location is volunteered:
"Thank you. I heard [LGA], [state]. Is that correct?"

If no location is volunteered:
"That is okay. I will use the registered location if your phone number matches a Tarié account."

### 4. Summary Confirmation

Agent:
"Before I submit, I have this as a [category] report: [short description]. Location is [location source]. Should I submit it?"

Expected responses:

- Yes, submit.
- No, correct it.
- Cancel.

If yes:
Submit to `POST /api/reports/voice-intake`.

If correction:
"Please tell me what to change."

If cancel:
"Okay. I will not submit this report."

### 5. Closing Confirmation

Agent:
"Your report has been received. Your reference ID is [reference ID]. It has been assigned to [category] with [severity] urgency. If this phone number matches your Tarié registration, you will also see it in your app report history."

## Explicit Repair State

Trigger repair when:

- Speech is not captured.
- The transcript is too noisy.
- Category or description is missing.
- The caller response conflicts with a previous answer.

Repair prompt:
"I am sorry, I did not capture that clearly. Please say it again in a short sentence."

Second repair:
"I still do not have enough information to file this accurately. Please tell me the main issue first, then the location."

Final repair:
"I cannot file this report accurately from the audio I have. Please try again, or use the Tarié app to submit the report with photos or video."

Repair principle:
Do not invent category, description, or location after a failed capture. State the gap plainly and ask again.

## Handoff and Cross-Channel Context

- The call sends the structured payload to the same report intake endpoint used by the app flow.
- The endpoint matches caller phone number to registered citizen phone.
- If matched, the report appears in app history with `channel: "voice"`.
- The same direct notification confirms receipt, category, and reference ID.
- If no phone match exists, the report is still stored with caller phone and volunteered location, but app history sync waits until identity matching is available.

## Pacing

- Pause briefly after each question.
- Ask one question per turn.
- Keep confirmations under one sentence when possible.
- Slow down on reference ID readback. Group it in chunks.

Example reference readback:
"Your reference ID is T R V, 260711, A B 12."
