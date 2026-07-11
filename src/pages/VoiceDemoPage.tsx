import { useState } from "react";
import { motion } from "framer-motion";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, ChevronLeft, Headphones, Info, PhoneCall, RotateCcw } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApp } from "@/context/AppContext";
import { VOICE_INTAKE_ENDPOINT } from "@/lib/voiceIntakeEndpoint";
import { DashboardReportCategory, LgaZoneStatus, ReportSeverity, VoiceIntakePayload } from "@/types";

// Gated preview of the voice reporting channel. It steps through the call
// script in docs/voice-conversation-design.md and submits to the same live
// endpoint a voice platform would call. Not linked from the bottom nav; open
// /voice-demo?voicePreview=true to use it.

interface DemoTurn {
  speaker: "agent" | "caller";
  text: string;
  repair?: boolean;
  unclear?: boolean;
}

interface DemoScenario {
  id: string;
  title: string;
  summary: string;
  defaultPhone: "registered" | string;
  note?: string;
  turns: DemoTurn[];
  payload: Omit<VoiceIntakePayload, "callerPhoneNumber" | "providerMetadata">;
}

interface VoiceIntakeResponse {
  referenceId: string;
  matchedCitizen: boolean;
  category: DashboardReportCategory;
  severity: ReportSeverity;
  estimatedLgaZoneStatus: LgaZoneStatus;
  notificationQueued: boolean;
}

const GREETING =
  "Hello, you have reached Tarié report intake. I can help you file a civic report for infrastructure, security, health, education, or another local issue. Are you calling to file a report?";
const ACKNOWLEDGE = "Thank you. I will ask a few short questions, then give you a reference ID.";
const CATEGORY_QUESTION =
  "What type of issue are you reporting: infrastructure, security, health, education, or something else?";
const LOCATION_QUESTION =
  "I will try to match this call to your Tarié registration using your phone number. If the issue is not in your registered LGA, please tell me the state and LGA.";

const SCENARIOS: DemoScenario[] = [
  {
    id: "registered-caller",
    title: "Registered caller",
    summary:
      "The caller's phone number matches a Tarié registration. The registered location is used and the receipt notification is queued.",
    defaultPhone: "registered",
    turns: [
      { speaker: "agent", text: GREETING },
      { speaker: "caller", text: "Yes, I want to file a report." },
      { speaker: "agent", text: ACKNOWLEDGE },
      { speaker: "agent", text: CATEGORY_QUESTION },
      { speaker: "caller", text: "Infrastructure. It is about drainage in my street." },
      { speaker: "agent", text: "I heard this as an Infrastructure report. Please tell me what happened." },
      {
        speaker: "caller",
        text: "The drainage has been blocked for over a week and flood water is entering houses. Children cannot get to school safely.",
      },
      { speaker: "agent", text: LOCATION_QUESTION },
      { speaker: "caller", text: "It is in my registered area." },
      {
        speaker: "agent",
        text: "That is okay. I will use the registered location if your phone number matches a Tarié account.",
      },
      {
        speaker: "agent",
        text: "Before I submit, I have this as an Infrastructure report: blocked drainage flooding homes and blocking school access. Location is your registered LGA. Should I submit it?",
      },
      { speaker: "caller", text: "Yes, submit it." },
    ],
    payload: {
      transcript:
        "Yes, I want to file a report. Infrastructure. It is about drainage in my street. The drainage has been blocked for over a week and flood water is entering houses. Children cannot get to school safely. It is in my registered area. Yes, submit it.",
      extractedCategory: "Infrastructure",
      extractedDescription:
        "Blocked drainage for over a week. Flood water is entering houses and children cannot get to school safely.",
    },
  },
  {
    id: "unregistered-caller",
    title: "Unregistered caller",
    summary:
      "No registration match. The volunteered state and LGA are used, and app history sync waits until the number is registered.",
    defaultPhone: "+234 802 555 0147",
    turns: [
      { speaker: "agent", text: GREETING },
      { speaker: "caller", text: "Yes. I need to report something that happened at our market." },
      { speaker: "agent", text: ACKNOWLEDGE },
      { speaker: "agent", text: CATEGORY_QUESTION },
      { speaker: "caller", text: "Security." },
      { speaker: "agent", text: "I heard this as a Security report. Please tell me what happened." },
      {
        speaker: "caller",
        text: "There was an armed robbery at the market junction last night. Traders are afraid to open their shops.",
      },
      { speaker: "agent", text: LOCATION_QUESTION },
      { speaker: "caller", text: "The market is in Warri South, Delta State." },
      { speaker: "agent", text: "Thank you. I heard Warri South, Delta. Is that correct?" },
      { speaker: "caller", text: "Yes, that is correct." },
      {
        speaker: "agent",
        text: "Before I submit, I have this as a Security report: armed robbery at the market junction last night. Location is Warri South, Delta. Should I submit it?",
      },
      { speaker: "caller", text: "Yes." },
    ],
    payload: {
      transcript:
        "Yes. I need to report something that happened at our market. Security. There was an armed robbery at the market junction last night. Traders are afraid to open their shops. The market is in Warri South, Delta State. Yes, that is correct. Yes.",
      extractedCategory: "Security",
      extractedDescription:
        "Armed robbery at the market junction last night. Traders are afraid to open their shops.",
      location: { state: "Delta", lga: "Warri South" },
    },
  },
  {
    id: "repair-state",
    title: "Repair state",
    summary:
      "Speech is not captured twice in a row. The agent states the gap plainly and asks again. It never guesses.",
    defaultPhone: "+234 703 214 8890",
    note:
      'If a third capture also fails, the agent does not guess. It closes with: "I cannot file this report accurately from the audio I have. Please try again, or use the Tarié app to submit the report with photos or video."',
    turns: [
      { speaker: "agent", text: GREETING },
      { speaker: "caller", text: "Yes." },
      { speaker: "agent", text: ACKNOWLEDGE },
      { speaker: "agent", text: CATEGORY_QUESTION },
      { speaker: "caller", text: "(response breaks up, no clear words captured)", unclear: true },
      {
        speaker: "agent",
        text: "I am sorry, I did not capture that clearly. Please say it again in a short sentence.",
        repair: true,
      },
      { speaker: "caller", text: "(still unclear, heavy background noise)", unclear: true },
      {
        speaker: "agent",
        text: "I still do not have enough information to file this accurately. Please tell me the main issue first, then the location.",
        repair: true,
      },
      {
        speaker: "caller",
        text: "Sorry. The main issue is a burst water pipe flooding Okumagba Avenue. I am in Warri South, Delta State.",
      },
      { speaker: "agent", text: "Thank you. I heard Warri South, Delta. Is that correct?" },
      { speaker: "caller", text: "Yes." },
      {
        speaker: "agent",
        text: "Before I submit, I have this as an Infrastructure report: burst water pipe flooding Okumagba Avenue. Location is Warri South, Delta. Should I submit it?",
      },
      { speaker: "caller", text: "Yes, submit it." },
    ],
    payload: {
      transcript:
        "Yes. (unclear audio) (unclear audio) Sorry. The main issue is a burst water pipe flooding Okumagba Avenue. I am in Warri South, Delta State. Yes. Yes, submit it.",
      extractedCategory: "Infrastructure",
      extractedDescription: "Burst water pipe flooding Okumagba Avenue.",
      location: { state: "Delta", lga: "Warri South" },
    },
  },
];

const severityClass: Record<ReportSeverity, string> = {
  low: "bg-muted text-muted-foreground border-border",
  medium: "bg-primary/10 text-primary border-primary/30",
  high: "bg-amber-500/15 text-amber-700 border-amber-500/30",
  critical: "bg-destructive/10 text-destructive border-destructive/30",
};

const zoneClass: Record<LgaZoneStatus, string> = {
  Stable: "bg-green-700/10 text-green-700 border-green-700/30",
  Elevated: "bg-amber-500/15 text-amber-700 border-amber-500/30",
  Critical: "bg-destructive/10 text-destructive border-destructive/30",
};

// Reference IDs are read back slowly, in chunks, per the conversation design
// doc: "TRV-260711-AB12" becomes "T R V, 260711, A B 12".
function chunkReferenceId(referenceId: string) {
  return referenceId
    .split("-")
    .map((part) => (/^\d+$/.test(part) ? part : part.replace(/([A-Za-z])/g, "$1 ").replace(/\s+/g, " ").trim()))
    .join(", ");
}

const VoiceDemoPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, syncRemoteReports } = useApp();

  const [scenario, setScenario] = useState<DemoScenario | null>(null);
  const [turnCount, setTurnCount] = useState(0);
  const [callerPhone, setCallerPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [response, setResponse] = useState<VoiceIntakeResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  if (searchParams.get("voicePreview") !== "true") {
    return <Navigate to="/home" replace />;
  }

  const selectScenario = (next: DemoScenario) => {
    setScenario(next);
    setTurnCount(1);
    setCallerPhone(next.defaultPhone === "registered" ? user?.phone ?? "+234 800 000 0000" : next.defaultPhone);
    setResponse(null);
    setErrorMessage("");
  };

  const reset = () => {
    setScenario(null);
    setTurnCount(0);
    setCallerPhone("");
    setResponse(null);
    setErrorMessage("");
  };

  const handleSubmit = async () => {
    if (!scenario || submitting) return;
    setSubmitting(true);
    setErrorMessage("");
    try {
      const payload: VoiceIntakePayload = {
        ...scenario.payload,
        callerPhoneNumber: callerPhone,
        providerMetadata: { provider: "in-app-demo", scenario: scenario.id },
      };
      const res = await fetch(VOICE_INTAKE_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `The endpoint responded with status ${res.status}.`);
      }
      setResponse((await res.json()) as VoiceIntakeResponse);
      void syncRemoteReports();
    } catch (submitError) {
      setErrorMessage(
        submitError instanceof TypeError
          ? "The intake endpoint did not respond. Start the app with npm run dev so the local API is mounted, then try again."
          : submitError instanceof Error
            ? submitError.message
            : "The report could not be submitted.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const visibleTurns = scenario ? scenario.turns.slice(0, turnCount) : [];
  const allTurnsShown = scenario ? turnCount >= scenario.turns.length : false;

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="bg-gradient-to-br from-primary/5 via-background to-accent/5 px-5 pt-12 pb-4">
        <button
          type="button"
          onClick={() => navigate("/reports")}
          className="flex items-center gap-1 text-muted-foreground text-sm mb-3 focus-ring rounded"
        >
          <ChevronLeft size={16} /> Back
        </button>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-foreground">Voice Reporting Preview</h1>
            <p className="text-[10px] text-muted-foreground tracking-wide uppercase">Gated demo, not public</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
            <Headphones size={20} />
          </div>
        </div>
      </div>

      <div className="px-5 pt-4 space-y-4">
        <div className="rounded-2xl bg-background/60 border border-border p-3 flex items-start gap-3">
          <Info size={18} className="text-primary mt-0.5 shrink-0" />
          <p className="text-xs text-muted-foreground leading-relaxed">
            This preview steps through the call script in docs/voice-conversation-design.md and submits to the live
            endpoint a voice platform would call: <span className="font-mono text-foreground">POST {VOICE_INTAKE_ENDPOINT}</span>.
            The report is filed by the same intake logic as the in-app form.
          </p>
        </div>

        {!scenario && (
          <section className="space-y-2">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Choose a call scenario</p>
            {SCENARIOS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectScenario(item)}
                className="w-full text-left glass-card-strong rounded-2xl p-4 transition-all hover:border-primary/40"
              >
                <div className="flex items-center gap-2">
                  <PhoneCall size={16} className="text-primary shrink-0" />
                  <p className="text-sm font-bold text-foreground">{item.title}</p>
                </div>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{item.summary}</p>
              </button>
            ))}
          </section>
        )}

        {scenario && (
          <>
            <section className="glass-card-strong rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-foreground">{scenario.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{scenario.summary}</p>
                </div>
                <Button variant="ghost" size="icon" className="shrink-0" onClick={reset} aria-label="Choose another scenario">
                  <RotateCcw size={16} />
                </Button>
              </div>
              <div>
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1.5 block">
                  Caller phone number
                </label>
                <Input
                  value={callerPhone}
                  onChange={(event) => setCallerPhone(event.target.value)}
                  disabled={Boolean(response)}
                  className="bg-card rounded-xl font-mono"
                />
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  A number that matches your registration links the report to your app history and queues the receipt
                  notification.
                </p>
              </div>
            </section>

            <section className="space-y-2">
              {visibleTurns.map((turn, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${turn.speaker === "caller" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${
                      turn.speaker === "caller"
                        ? "bg-primary text-primary-foreground"
                        : "glass-card-strong"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <p
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                          turn.speaker === "caller" ? "text-primary-foreground/70" : "text-muted-foreground"
                        }`}
                      >
                        {turn.speaker === "caller" ? "Caller" : "Tarié Intake"}
                      </p>
                      {turn.repair && (
                        <Badge variant="outline" className="text-[9px] bg-amber-500/15 text-amber-700 border-amber-500/30">
                          Repair state
                        </Badge>
                      )}
                    </div>
                    <p
                      className={`text-sm mt-1 leading-relaxed ${
                        turn.unclear ? "italic text-muted-foreground" : ""
                      }`}
                    >
                      {turn.text}
                    </p>
                  </div>
                </motion.div>
              ))}

              {response && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex justify-start">
                  <div className="max-w-[85%] rounded-2xl px-3.5 py-2.5 glass-card-strong">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Tarié Intake</p>
                    <p className="text-sm mt-1 leading-relaxed">
                      Your report has been received. Your reference ID is {chunkReferenceId(response.referenceId)}. It
                      has been assigned to {response.category} with {response.severity} urgency. If this phone number
                      matches your Tarié registration, you will also see it in your app report history.
                    </p>
                  </div>
                </motion.div>
              )}
            </section>

            {scenario.note && !response && (
              <div className="rounded-2xl bg-background/60 border border-border p-3">
                <p className="text-[11px] text-muted-foreground leading-relaxed">{scenario.note}</p>
              </div>
            )}

            {errorMessage && <p className="text-xs text-destructive font-medium">{errorMessage}</p>}

            {!response && !allTurnsShown && (
              <Button onClick={() => setTurnCount((count) => count + 1)} className="w-full h-12 rounded-xl">
                Next turn
                <ArrowRight size={16} />
              </Button>
            )}

            {!response && allTurnsShown && (
              <Button onClick={handleSubmit} disabled={submitting || !callerPhone.trim()} className="w-full h-12 rounded-xl">
                {submitting ? "Submitting to intake endpoint" : "Submit to intake endpoint"}
                <ArrowRight size={16} />
              </Button>
            )}

            {response && (
              <motion.section
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border border-primary/25 bg-primary/5 p-4 space-y-3"
              >
                <div>
                  <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Endpoint response</p>
                  <p className="font-mono text-lg font-bold text-foreground mt-1">{response.referenceId}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline" className="bg-card">{response.category}</Badge>
                  <Badge variant="outline" className={severityClass[response.severity]}>{response.severity}</Badge>
                  <Badge variant="outline" className={zoneClass[response.estimatedLgaZoneStatus]}>
                    {response.estimatedLgaZoneStatus}
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <p>Registration match: {response.matchedCitizen ? "yes" : "no"}</p>
                  <p>
                    Receipt notification: {response.notificationQueued ? "queued" : "waiting for a registration match"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button size="sm" className="rounded-full" onClick={() => navigate("/reports")}>
                    Open report history
                  </Button>
                  {response.notificationQueued && (
                    <Button size="sm" variant="outline" className="rounded-full" onClick={() => navigate("/announcements")}>
                      View notification
                    </Button>
                  )}
                  <Button size="sm" variant="outline" className="rounded-full" onClick={reset}>
                    Run another scenario
                  </Button>
                </div>
              </motion.section>
            )}
          </>
        )}
      </div>

      <BottomNav />
    </div>
  );
};

export default VoiceDemoPage;
