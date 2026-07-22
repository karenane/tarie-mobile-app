import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Info, Mic, MicOff, PhoneCall, RotateCcw, Send, Volume2 } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import BottomNav from "@/components/BottomNav";
import { useApp } from "@/context/AppContext";
import { VOICE_INTAKE_ENDPOINT } from "@/lib/voiceIntakeEndpoint";
import { DashboardReportCategory, LgaZoneStatus, ReportSeverity, VoiceIntakeLocation, VoiceIntakePayload } from "@/types";

type ConversationState = "idle" | "greeting" | "category" | "description" | "location" | "confirm" | "submitting" | "closing" | "complete" | "repair";

interface Message {
  id: string;
  speaker: "agent" | "caller";
  text: string;
  timestamp: Date;
}

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  Infrastructure: ["drain", "road", "bridge", "pipe", "water", "electricity", "light", "gutter", "culvert", "infrastructure", "pothole", "street", "housing", "toilet", "waste", "garbage"],
  Security: ["theft", "robbery", "attack", "security", "criminal", "burglar", "steal", "thief", "crime", "murder", "assault", "kidnap", "bandit"],
  Health: ["hospital", "health", "sick", "disease", "malaria", "cholera", "medical", "doctor", "clinic", "patient", "illness", "medicine", "outbreak"],
  Education: ["school", "education", "teacher", "student", "learning", "class", "exam", "university", "college", "academic"],
  Emergency: ["emergency", "fire", "accident", "flood", "collapse", "urgent", "rescue", "trapped", "disaster"],
  Corruption: ["corrupt", "bribe", "embezzle", "fraud", "steal public", "misuse"],
  Safety: ["safety", "dangerous", "hazard", "fire", "explosion", "chemical", "toxic"],
};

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

function classifyCategory(transcript: string): string {
  const lower = transcript.toLowerCase();
  let best: { category: string; score: number } | null = null;
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    const score = keywords.reduce((acc, kw) => acc + (lower.includes(kw) ? 1 : 0), 0);
    if (score > 0 && (!best || score > best.score)) {
      best = { category, score };
    }
  }
  return best?.category ?? "Other";
}

function chunkReferenceId(referenceId: string) {
  return referenceId
    .split("-")
    .map((part) => (/^\d+$/.test(part) ? part : part.replace(/([A-Za-z])/g, "$1 ").replace(/\s+/g, " ").trim()))
    .join(", ");
}

interface VoiceResponse {
  referenceId: string;
  matchedCitizen: boolean;
  category: DashboardReportCategory;
  severity: ReportSeverity;
  estimatedLgaZoneStatus: LgaZoneStatus;
  notificationQueued: boolean;
}

const VoiceDemoPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, syncRemoteReports } = useApp();

  const [messages, setMessages] = useState<Message[]>([]);
  const [state, setState] = useState<ConversationState>("idle");
  const [callerPhone, setCallerPhone] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [response, setResponse] = useState<VoiceResponse | null>(null);
  const [error, setError] = useState("");
  const [liveCategory, setLiveCategory] = useState<string>("");
  const [liveDescription, setLiveDescription] = useState<string>("");
  const [liveLocation, setLiveLocation] = useState<VoiceIntakeLocation>({});
  const [repairCount, setRepairCount] = useState(0);
  const [isMicHeld, setIsMicHeld] = useState(false);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const synthRef = useRef(window.speechSynthesis);

  useEffect(() => {
    if (searchParams.get("voicePreview") !== "true") {
      navigate("/home", { replace: true });
    }
  }, [searchParams, navigate]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, interimTranscript]);

  const addMessage = (speaker: "agent" | "caller", text: string) => {
    setMessages((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, speaker, text, timestamp: new Date() }]);
  };

  const speak = (text: string): Promise<void> => {
    return new Promise((resolve) => {
      if (!synthRef.current) {
        resolve();
        return;
      }
      synthRef.current.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.95;
      utterance.pitch = 1;
      utterance.volume = 1;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => {
        setIsSpeaking(false);
        resolve();
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        resolve();
      };
      synthRef.current.speak(utterance);
    });
  };

  const startRecognition = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Speech recognition is not supported in this browser. Please use Chrome or Edge.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-NG";

    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event) => {
      let interim = "";
      let final = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          final += transcript;
        } else {
          interim += transcript;
        }
      }
      setInterimTranscript(interim);
      if (final) {
        handleUserInput(final.trim());
      }
    };
    recognition.onerror = (event) => {
      setIsListening(false);
      setInterimTranscript("");
      if (event.error === "no-speech") {
        handleUserInput("");
      } else if (event.error !== "aborted") {
        setError(`Microphone error: ${event.error}`);
      }
    };
    recognition.onend = () => {
      setIsListening(false);
      setInterimTranscript("");
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const stopRecognition = () => {
    if (recognitionRef.current) {
      recognitionRef.current.abort();
      recognitionRef.current = null;
    }
    setIsListening(false);
    setInterimTranscript("");
  };

  const advanceConversation = async (userText: string) => {
    addMessage("caller", userText);
    const lower = userText.toLowerCase();

    switch (state) {
      case "greeting": {
        if (lower.includes("no") || lower.includes("wrong number") || lower.includes("not calling")) {
          addMessage("agent", "Understood. This line is for filing Tarié civic reports. Please use the Tarié app for other account needs.");
          setState("idle");
          return;
        }
        if (lower.includes("yes") || lower.includes("file") || lower.includes("report") || lower.includes("issue")) {
          await speak("Thank you. I will ask a few short questions, then give you a reference ID.");
          addMessage("agent", "Thank you. I will ask a few short questions, then give you a reference ID.");
          setState("category");
          await speak("What type of issue are you reporting: Infrastructure, Security, Health, Education, Emergency, or something else?");
          addMessage("agent", "What type of issue are you reporting: Infrastructure, Security, Health, Education, Emergency, or something else?");
          return;
        }
        await speak("I can help record a local issue and send it to the Tarié reporting system. Would you like to file a report now?");
        addMessage("agent", "I can help record a local issue and send it to the Tarié reporting system. Would you like to file a report now?");
        return;
      }
      case "category": {
        const category = classifyCategory(userText) || "Other";
        setLiveCategory(category);
        await speak(`I heard this as a ${category} report. Please tell me what happened.`);
        addMessage("agent", `I heard this as a ${category} report. Please tell me what happened.`);
        setState("description");
        return;
      }
      case "description": {
        setLiveDescription(userText);
        await speak("I will try to match this call to your Tarié registration using your phone number. If the issue is not in your registered LGA, please tell me the state and LGA.");
        addMessage("agent", "I will try to match this call to your Tarié registration using your phone number. If the issue is not in your registered LGA, please tell me the state and LGA.");
        setState("location");
        return;
      }
      case "location": {
        if (lower.includes("register") || lower.includes("my area") || lower.includes("same area") || lower.includes("my lga")) {
          setLiveLocation({});
        } else {
          setLiveLocation({ raw: userText });
        }
        const locationSource = liveLocation.raw || userText || "your registered area";
        await speak(`Before I submit, I have this as a ${liveCategory} report: ${userText}. Location is ${locationSource}. Should I submit it?`);
        addMessage("agent", `Before I submit, I have this as a ${liveCategory} report: ${userText}. Location is ${locationSource}. Should I submit it?`);
        setState("confirm");
        return;
      }
      case "confirm": {
        if (lower.includes("yes") || lower.includes("submit") || lower.includes("correct") || lower.includes("yeah")) {
          setState("submitting");
          await submitReport();
          return;
        }
        if (lower.includes("no") || lower.includes("wrong") || lower.includes("change")) {
          await speak("Please tell me what to change.");
          addMessage("agent", "Please tell me what to change.");
          setState("repair");
          return;
        }
        await speak("Should I submit it? Please say yes or no.");
        addMessage("agent", "Should I submit it? Please say yes or no.");
        return;
      }
      case "repair": {
        setLiveDescription((prev) => (prev ? `${prev} ${userText}` : userText));
        setState("confirm");
        await speak(`Before I submit, I have this as a ${liveCategory} report: ${liveDescription || userText}. Should I submit it?`);
        addMessage("agent", `Before I submit, I have this as a ${liveCategory} report: ${liveDescription || userText}. Should I submit it?`);
        return;
      }
      default:
        return;
    }
  };

  const handleUserInput = async (text: string) => {
    if (!text) {
      const repairPrompt = state === "repair"
        ? "I still do not have enough information to file this accurately. Please tell me the main issue first, then the location."
        : "I am sorry, I did not capture that clearly. Please say it again in a short sentence.";
      addMessage("agent", repairPrompt);
      await speak(repairPrompt);
      setRepairCount((c) => c + 1);
      if (repairCount >= 2) {
        addMessage("agent", "I cannot file this report accurately from the audio I have. Please try again, or use the Tarié app to submit the report with photos or video.");
        await speak("I cannot file this report accurately from the audio I have. Please try again, or use the Tarié app to submit the report with photos or video.");
        setState("idle");
      }
      return;
    }
    setRepairCount(0);
    await advanceConversation(text);
  };

  const submitReport = async () => {
    if (!callerPhone.trim()) {
      setError("Caller phone number is required to submit.");
      setState("confirm");
      return;
    }
    try {
      const payload: VoiceIntakePayload = {
        transcript: messages.filter((m) => m.speaker === "caller").map((m) => m.text).join(" "),
        extractedCategory: liveCategory,
        extractedDescription: liveDescription,
        callerPhoneNumber: callerPhone,
        location: liveLocation,
        providerMetadata: { provider: "in-app-demo", source: "voice-demo" },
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
      const data = (await res.json()) as VoiceResponse;
      setResponse(data);
      setState("closing");
      const closing = `Your report has been received. Your reference ID is ${chunkReferenceId(data.referenceId)}. It has been assigned to ${data.category} with ${data.severity} urgency. If this phone number matches your Tarié registration, you will also see it in your app report history.`;
      addMessage("agent", closing);
      await speak(closing);
      setState("complete");
      void syncRemoteReports();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "The report could not be submitted.",
      );
      setState("confirm");
    }
  };

  const startConversation = async () => {
    setError("");
    setResponse(null);
    setRepairCount(0);
    setCallerPhone(user?.phone ?? "+234 800 000 0000");
    setLiveCategory("");
    setLiveDescription("");
    setLiveLocation({});

    setMessages([]);
    setState("greeting");

    const greeting = "Hello, you have reached Tarié report intake. I can help you file a civic report for infrastructure, security, health, education, or another local issue. Are you calling to file a report?";
    addMessage("agent", greeting);
    await speak(greeting);
  };

  const resetConversation = () => {
    stopRecognition();
    synthRef.current.cancel();
    setIsSpeaking(false);
    setIsListening(false);
    setMessages([]);
    setState("idle");
    setResponse(null);
    setInterimTranscript("");
    setLiveCategory("");
    setLiveDescription("");
    setLiveLocation({});
    setCallerPhone("");
    setError("");
  };

  const toggleMic = () => {
    if (isListening) {
      stopRecognition();
    } else {
      setError("");
      startRecognition();
    }
  };

  if (searchParams.get("voicePreview") !== "true") {
    navigate("/home", { replace: true });
    return null;
  }

  return (
    <div className="min-h-screen bg-background pb-24 flex flex-col">
      <div className="bg-gradient-to-br from-primary/5 via-background to-accent/5 px-5 pt-12 pb-4">
        <button
          type="button"
          onClick={() => navigate("/reports")}
          className="flex items-center gap-1 text-muted-foreground text-sm mb-3 focus-ring rounded"
        >
          <ArrowLeft size={16} /> Back
        </button>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-foreground flex items-center gap-2">
              <PhoneCall size={20} className="text-primary" />
              Voice Reporting
            </h1>
            <p className="text-[10px] text-muted-foreground tracking-wide uppercase">Live voice intake</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-[9px]">
              {isListening ? "Listening" : isSpeaking ? "Speaking" : state === "complete" ? "Complete" : "Idle"}
            </Badge>
          </div>
        </div>
      </div>

      <div className="px-5 pt-4 space-y-4 flex-1 flex flex-col">
        {state === "idle" && (
          <section className="space-y-3">
            <div className="rounded-2xl bg-background/60 border border-border p-3 flex items-start gap-3">
              <Info size={18} className="text-primary mt-0.5 shrink-0" />
              <p className="text-xs text-muted-foreground leading-relaxed">
                Start a live voice report. The agent will guide you through category, description, and location.
                Speak naturally after each prompt. Make sure your microphone is working and you are using Chrome or Edge.
              </p>
            </div>

            <div className="rounded-2xl bg-primary/5 border border-primary/20 p-5 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                  <PhoneCall size={24} />
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground">Tarié Intake Agent</p>
                  <p className="text-xs text-muted-foreground">Available now</p>
                </div>
              </div>
              <Button onClick={startConversation} className="w-full h-12 rounded-xl gap-2">
                <Mic size={18} />
                Start Voice Report
              </Button>
            </div>
          </section>
        )}

        {state !== "idle" && (
          <div className="space-y-3 flex-1">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Live transcript</p>
              <Button variant="ghost" size="icon" className="shrink-0" onClick={resetConversation} aria-label="Reset">
                <RotateCcw size={16} />
              </Button>
            </div>

            <div className="space-y-2 max-h-[60vh] overflow-y-auto no-scrollbar pr-1">
              <AnimatePresence initial={false}>
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex ${msg.speaker === "caller" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${
                        msg.speaker === "caller"
                          ? "bg-primary text-primary-foreground"
                          : "glass-card-strong"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <p
                          className={`text-[10px] font-bold uppercase tracking-wider ${
                            msg.speaker === "caller" ? "text-primary-foreground/70" : "text-muted-foreground"
                          }`}
                        >
                          {msg.speaker === "caller" ? "You" : "Tarié"}
                        </p>
                      </div>
                      <p className={`text-sm mt-1 leading-relaxed ${msg.speaker === "caller" ? "text-primary-foreground" : ""}`}>
                        {msg.text}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

            {interimTranscript && (
              <div className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl px-3.5 py-2.5 bg-primary/80 text-primary-foreground">
                  <p className="text-sm leading-relaxed italic opacity-80">{interimTranscript}</p>
                </div>
              </div>
            )}

            {isSpeaking && (
              <div className="flex justify-start">
                <div className="glass-card-strong rounded-2xl px-4 py-3 flex items-center gap-2">
                  <Volume2 size={14} className="text-primary" />
                  <div className="flex items-end gap-0.5 h-3">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <motion.div
                        key={i}
                        className="w-0.5 bg-primary rounded-full"
                        animate={{ height: [4, 12, 6, 14, 4] }}
                        transition={{ duration: 1, repeat: Infinity, delay: i * 0.1 }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {state !== "complete" && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onMouseDown={() => setIsMicHeld(true)}
                  onMouseUp={() => setIsMicHeld(false)}
                  onMouseLeave={() => setIsMicHeld(false)}
                  onTouchStart={() => setIsMicHeld(true)}
                  onTouchEnd={() => setIsMicHeld(false)}
                  onClick={toggleMic}
                  disabled={isSpeaking}
                  className={`
                    relative w-20 h-20 rounded-full flex items-center justify-center transition-all duration-200
                    ${isListening ? "bg-destructive text-destructive-foreground scale-110" : isSpeaking ? "bg-muted text-muted-foreground opacity-50" : "bg-primary text-primary-foreground"}
                    ${isSpeaking ? "cursor-not-allowed" : "cursor-pointer active:scale-95"}
                  `}
                >
                  {isListening ? (
                    <motion.div
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ duration: 1, repeat: Infinity }}
                    >
                      <MicOff size={28} />
                    </motion.div>
                  ) : (
                    <Mic size={28} />
                  )}
                  {isListening && (
                    <motion.div
                      className="absolute inset-0 rounded-full border-2 border-destructive"
                      animate={{ scale: [1, 1.4], opacity: [1, 0] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                    />
                  )}
                </button>
              </div>
              <p className="text-center text-xs text-muted-foreground">
                {isListening ? "Listening... tap to stop" : isSpeaking ? "Agent is speaking..." : "Tap the mic to speak"}
              </p>

              {state === "confirm" && (
                <div className="flex gap-2">
                  <Input
                    value={callerPhone}
                    onChange={(e) => setCallerPhone(e.target.value)}
                    placeholder="Caller phone number"
                    className="bg-card rounded-xl font-mono"
                  />
                </div>
              )}
            </div>
          )}

          {error && <p className="text-xs text-destructive font-medium">{error}</p>}

        {state === "complete" && response && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-primary/25 bg-primary/5 p-4 space-y-3"
          >
            <div>
              <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Report submitted</p>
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
              <p>Receipt notification: {response.notificationQueued ? "queued" : "waiting for a registration match"}</p>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="sm" className="rounded-full" onClick={() => navigate("/reports")}>
                Open report history
              </Button>
              <Button size="sm" variant="outline" className="rounded-full" onClick={resetConversation}>
                Run another call
              </Button>
            </div>
          </motion.section>
        )}
      </div>
        )}

      <BottomNav />
    </div>
    </div>
  );
};

export default VoiceDemoPage;

declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognition;
    webkitSpeechRecognition: new () => SpeechRecognition;
  }
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: (event: SpeechRecognitionEvent) => void;
  onerror: (event: SpeechRecognitionErrorEvent) => void;
  onend: () => void;
  onstart: () => void;
  start(): void;
  stop(): void;
  abort(): void;
}

interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}

interface SpeechRecognitionResultList {
  length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}
