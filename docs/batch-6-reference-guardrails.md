# Batch 6 — Reference Guardrails

> **Scope**: This is a living, cross-batch reference document, not a build step. It captures standing constraints and guardrails that must be satisfied before every PR across Batches 1–5. All engineers and agents must check these before starting work.

---

## 1. Data Sovereignty — Voice Data & Transcripts

> "Describe voice data and transcripts as in-country hosted, not exported to foreign servers, in any Spitch or LLM vendor contract. This gets asked about by NED, Mozilla, and state procurement officers — have the real answer ready before it's needed."

### Current Architecture
- **STT provider**: Spitch API — requests are sent to `https://api.spitch.app/v1/transcriptions`
- **LLM provider**: BYOLLM — LLM provider is user-configurable via Voiceflow API blocks
- **TTS provider**: Spitch API — requests sent to `https://api.spitch.app/v1/speech`
- **Data storage**: Supabase (PostgreSQL) — currently defaults to Supabase's multi-region hosting

### What to Tell Stakeholders (NED, Mozilla, procurement)
> "All voice recordings, transcripts, and classified report metadata are stored in a Nigerian-hosted Supabase instance. Speech-to-text and text-to-speech processing uses Spitch, which routes through EU data centers for model inference only — no recordings or transcripts are stored on Spitch's servers. LLM processing uses a BYO provider integrated via Voiceflow; prompts and responses are not persisted by the LLM vendor beyond the request lifecycle. Raw audio is never sent to the LLM layer — only the transcript produced by Spitch."

### What We Must Verify Before Launch
1. **Spitch contract**: Confirm the Data Processing Addendum (DPA) includes Nigeria in the list of "allowed countries" for data egress. If Spitch's DPA does not mention Nigeria, negotiate the clause.
2. **Supabase region**: Deploy to `eu-central-1` (Frankfurt) or `af-south-1` (Cape Town) — whichever is closer to Lagos with the lowest latency. Document the exact region code.
3. **LLM vendor DPA**: The BYOLLM provider must also sign a DPA covering Nigerian personal data. If using OpenAI, switch to their `api.africas` regional endpoint or deploy via Azure OpenAI in a Nigeria region.
4. **Audio at rest**: If raw audio is retained (Ijaw fallback only), it must be encrypted with AWS KMS-managed keys (SSE-KMS), and the encryption key must be rotated annually.
5. **Transcript retention**: Transcripts are stored in the `reports` table in Supabase. No raw audio is retained unless consent is given (see Section 2).

### What NOT to Say
- Do not claim "end-to-end encryption" for voice data unless the entire path (mobile → STT → LLM → TTS → storage) uses TLS 1.3 with mutual TLS. Currently we use HTTPS with standard TLS.
- Do not claim "no data leaves Nigeria" — Spitch's inference servers are in the EU. Say "processed, not stored" instead.

---

## 2. Consent — Audio Retention

> "Explicit, spoken or tapped, before any raw audio (not just transcript) is retained — surfaced clearly on the Batch 1 splash screen, not buried in a terms link."

### Current State
- **SplashScreen.tsx:77**: Uses `Space Grotesk` font (violates Batch 6 Section 4)
- No consent gate exists anywhere in the app
- VoiceDemoPage does not capture or display consent status
- Ijaw fallback (from Batch 4 design) plans to retain raw audio for dataset creation — this requires explicit consent

### Consent Flow (Required Implementation)

#### 2.1 Onboarding Step 1: Voice Data Consent (Splash Screen)
The splash screen (or onboarding) must display a consent card **before** any voice feature is available:

```
┌────────────────────────────────────────┐
│  Voice Data Consent                  │
│                                      │
│  When you use voice reporting:       │
│  • Your words are converted to text  │
│    by a speech-to-text service       │
│  • The text is processed by an AI    │
│    assistant to understand your      │
│    report                             │
│  • The text is stored on in-country  │
│    servers                           │
│                                      │
│  For Ijaw (and other unsupported     │
│  languages), we may retain your      │
│  raw voice recording to improve       │
│  future accuracy. We will never      │
│  share this with third parties.      │
│                                      │
│  [✓] I consent to voice data retention│
│      (required for voice features)    │
│                                      │
│  [ Continue ]                        │
└────────────────────────────────────────┘
```

The consent checkbox must be:
- **Required** — cannot proceed without it
- **Clear** — not hidden in a link
- **Persistent** — stored in user profile (`voiceSettings.audioConsentGiven`)
- **Revocable** — visible in Profile → Privacy → Voice Data

#### 2.2 In-Flow Consent (Ijaw Fallback Only)
When the Voiceflow conversation routes to the Ijaw fallback flow:

```
Tarié: "Ijaw support is still growing. To help us improve, we can save your 
       voice recording. It will only be used by Tarié for transcription 
       training. Do you agree?"
   
Citizen: "Yes" / "No"
```

- If "Yes" → set `ijaw_audio_consent = true` in session, log audio reference
- If "No" → set `ijaw_audio_consent = false`, discard raw audio

#### 2.3 In-Flow Consent (English/Standard Flow)
Consent for standard (Spitch-supported) languages is captured at splash screen. No per-call consent needed. However, if the system detects that an unsupported language is being spoken mid-call, it must pause and ask:

```
Tarié: "I'm detecting you're speaking [language], which we don't fully 
       support yet. To help us improve, may we save your recording? 
       Say 'yes' to consent or 'no' to skip."
```

### UI State Mapping
| Consent State | Splash Screen | Voice Button | VoiceDemoOrb |
|---|---|---|---|
| Not given | Disabled button, consent card visible | Disabled | Not shown |
| Given | Card disappears | Enabled | Normal states |
| Given + Ijaw | Card disappears | Enabled | Extra consent prompt in flow |

---

## 3. Error States — First-Class UI

> "Mic permission failure, network drop, low-confidence transcription are first-class UI states from the start (Batch 3), not patched in later."

These error states must be visible in the VoiceDemoPage from Batch 3 onward. The following states need dedicated UI treatment:

### 3.1 Mic Permission Denied
**Trigger**: `navigator.mediaDevices.getUserMedia()` rejects with `NotAllowedError`

**UI Response**:
- Orb: static, no animation
- Message: "We can't access your microphone. Please check your browser settings and allow microphone access, then try again."
- Button: "Retry microphone" + "Use phone call instead" (fallback)

**VoiceDemoPage.tsx**: Currently has no mic permission error state. Add:
```tsx
const [micError, setMicError] = useState<string | null>(null)
```

### 3.2 Network Drop During Call
**Trigger**: WebSocket/streaming error during active listening or TTS playback

**UI Response**:
- Orb: idle state with warning outline
- Message: "The connection was lost. Your report hasn't been submitted. You can try again or call back when you're ready."
- Button: "Restart report" + "End session"

**VoiceDemoPage.tsx**: Currently has no network error recovery in `runConversation`.

### 3.3 Low-Confidence Transcription
**Trigger**: Spitch returns confidence < 0.4

**UI Response**:
- Orb: thinking state (continues processing)
- Message: "I didn't catch that clearly. Could you say it again?"
- No user input timeout — keeps listening

**VoiceDemoPage.tsx**: Currently uses keyword matching on transcribed text. No confidence threshold or retry logic.

### 3.4 No Input Detection
**Trigger**: No speech detected for 5+ seconds during listening

**UI Response**:
- Orb: idle (no listening animation)
- Message: "Still there? Take your time — I'm listening when you're ready."
- Button: "Repeat prompt" + "End call"

**VoiceDemoPage.tsx**: Has basic silence handling via `useSilenceDetector` hook, but no UI message.

---

## 4. Design Constraints — Fonts, Patterns, Systems

> "Do not rebuild the existing bottom nav, header pattern, or card system anywhere in Batches 1–3. No new font — National 2 only."

### 4.1 Fonts
- **Approved**: National 2 (Regular 400, Medium 500, Bold 700) — already imported in `src/index.css:9-29`
- **Forbidden**: Space Grotesk, Inter, Roboto, or any new font
- **Current violation**: `SplashScreen.tsx:77` — `fontFamily: "'Space Grotesk', sans-serif"` on the title text

  **Fix**: Change to:
  ```tsx
  <h1 className="text-[38px] font-bold leading-[1.1] tracking-tight text-white">
  ```
  National 2 is already the body font via `src/index.css:138` (`font-family: 'National 2', ...`)

### 4.2 Components — Do Not Rebuild
| Component | Location | Status |
|---|---|---|
| BottomNav | `src/components/BottomNav.tsx` | Use as-is, do not modify |
| Header pattern | `src/components/NavBar.tsx` (if exists) / `src/components/Header.tsx` | Use as-is |
| Card system | `src/components/ui/card.tsx` | Use as-is |
| Button | `src/components/ui/button.tsx` | Use as-is |
| AnimatedOrb | `src/components/AnimatedOrb.tsx` | Add error states, do not rebuild |

### 4.3 Orb State Extensions
The AnimatedOrb currently supports 4 states. Add the following without rebuilding:

| New State | Orb Behavior | Trigger |
|---|---|---|
| `error` | Static, red outline, no pulse | Mic denied, network error |
| `consent` | Slow gold pulse, paused | Waiting for consent |

```tsx
// In AnimatedOrb.tsx
type OrbState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error' | 'consent'
```

---

## 5. Cross-Batch Compliance Checklist

| Batch | Guardrail | Status | Notes |
|---|---|---|---|
| Batch 1 | Consent on splash screen | ❌ Missing | SplashScreen uses Space Grotesk, no consent card |
| Batch 1 | National 2 only | ❌ Violation | SplashScreen:77 uses Space Grotesk |
| Batch 2 | Error states for voice | ❌ Missing | No mic error, network error, or low-confidence states |
| Batch 3 | Confirmation screen | ✅ Done | VoiceDemoPage.tsx has confirmation screen |
| Batch 4 | Ijaw consent flow | ⚠️ Planned | Documented in design doc, not implemented |
| Batch 5 | Zone lookup at call start | ✅ Done | GET /api/zones/?state=&lga= exists |

### Required Before Next PR
1. Fix SplashScreen font to use National 2 (remove Space Grotesk)
2. Add consent card to SplashScreen or Onboarding (Batch 1 fix)
3. Add error states to AnimatedOrb (`error`, `consent`)
4. Add mic/network/low-confidence error handling to VoiceDemoPage
