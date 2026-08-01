'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, Info, Mic, MicOff, PhoneCall, RotateCcw, Send, Volume2, AlertCircle, CheckCircle2, Edit3, ShieldAlert, Clock, FileVideo, Camera, Trash2, ExternalLink } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import BottomNav from '@/components/BottomNav'
import { useApp } from '@/context/AppContext'
import { VOICE_INTAKE_ENDPOINT } from '@/lib/voiceIntakeEndpoint'
import { detectUrgency } from '@/lib/reporting'
import { DashboardReportCategory, LgaZoneStatus, ReportSeverity, VoiceIntakeLocation, VoiceIntakePayload, CitizenReport } from '@/types'
import { AnimatedOrb } from '@/components/AnimatedOrb'
import { useMicrophoneAmplitude, useSpeechAmplitude, useSilenceDetector } from '@/hooks/useVoiceAudio'

type Screen = 'idle' | 'listening' | 'thinking' | 'speaking' | 'confirmation' | 'submitted' | 'error' | 'consent'

interface Message {
  id: string
  speaker: 'agent' | 'caller'
  text: string
  timestamp: Date
}

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  Infrastructure: ['drain', 'road', 'bridge', 'pipe', 'water', 'electricity', 'light', 'gutter', 'culvert', 'infrastructure', 'pothole', 'street', 'housing', 'toilet', 'waste', 'garbage'],
  Security: ['theft', 'robbery', 'attack', 'security', 'criminal', 'burglar', 'steal', 'thief', 'crime', 'murder', 'assault', 'kidnap', 'bandit'],
  Health: ['hospital', 'health', 'sick', 'disease', 'malaria', 'cholera', 'medical', 'doctor', 'clinic', 'patient', 'illness', 'medicine', 'outbreak'],
  Education: ['school', 'education', 'teacher', 'student', 'learning', 'class', 'exam', 'university', 'college', 'academic'],
  Emergency: ['emergency', 'fire', 'accident', 'flood', 'collapse', 'urgent', 'rescue', 'trapped', 'disaster'],
  Corruption: ['corrupt', 'bribe', 'embezzle', 'fraud', 'steal public', 'misuse'],
  Safety: ['safety', 'dangerous', 'hazard', 'fire', 'explosion', 'chemical', 'toxic'],
}

function classifyCategory(transcript: string): string {
  const lower = transcript.toLowerCase()
  let best: { category: string; score: number } | null = null
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    const score = keywords.reduce((acc, kw) => acc + (lower.includes(kw) ? 1 : 0), 0)
    if (score > 0 && (!best || score > best.score)) {
      best = { category, score }
    }
  }
  return best?.category ?? 'Other'
}

function chunkReferenceId(referenceId: string) {
  return referenceId
    .split('-')
    .map((part) => (/^\d+$/.test(part) ? part : part.replace(/([A-Za-z])/g, "$1 ").replace(/\s+/g, " ").trim()))
    .join(", ")
}

const CITIZEN_REPORT_CATEGORIES = [
  { value: "Infrastructure" as const, label: "Infrastructure" },
  { value: "Security" as const, label: "Security" },
  { value: "Health" as const, label: "Health" },
  { value: "Education" as const, label: "Education" },
  { value: "Other" as const, label: "Other" },
]

const VoiceDemoPage = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user, syncRemoteReports } = useApp()

  const [messages, setMessages] = useState<Message[]>([])
  const [screen, setScreen] = useState<Screen>('idle')
  const [callerPhone, setCallerPhone] = useState('')
  const [interimTranscript, setInterimTranscript] = useState('')
  const [error, setError] = useState('')
  const [liveCategory, setLiveCategory] = useState<string>('')
  const [liveDescription, setLiveDescription] = useState('')
  const [liveLocation, setLiveLocation] = useState<VoiceIntakeLocation>({})
  const [report, setReport] = useState<CitizenReport | null>(null)
  const [reportReferenceId, setReportReferenceId] = useState('')
  const [reportLga, setReportLga] = useState('')
  const [reportCategory, setReportCategory] = useState<string>('')
  const [editTranscript, setEditTranscript] = useState('')

  // Batch 5: Zone status and urgency
  const [zoneStatus, setZoneStatus] = useState<LgaZoneStatus | null>(null)
  const [isUrgencyDetected, setIsUrgencyDetected] = useState(false)

  // Get language from user profile
  const languageCode = user?.voiceSettings?.language ?? "en"

  // Real audio hooks
  const {
    amplitude: micAmplitude,
    isInitialized: micInitialized,
    hasPermission,
    permissionStatus,
    audioError,
    start: startMic,
    stop: stopMic,
    isSilent,
  } = useMicrophoneAmplitude({ smoothness: 0.3, threshold: 0.015, silenceTimeout: 4500 })

  const {
    amplitude: speechAmplitude,
    start: startSpeechCapture,
    stop: stopSpeechCapture,
  } = useSpeechAmplitude()

  // Orb state synchronization
  const [orbState, setOrbState] = useState<'idle' | 'listening' | 'thinking' | 'speaking'>('idle')

  // Combined amplitude: use mic for listening, speech for speaking
  const orbAmplitude = screen === 'listening' ? micAmplitude : speechAmplitude

  const [showSilencePrompt, setShowSilencePrompt] = useState(false)

  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const synthRef = useRef(window.speechSynthesis)
  const silenceEndTimerRef = useRef<NodeJS.Timeout | null>(null)

  // Silence detector
  const { reset: resetSilence } = useSilenceDetector(
    screen === 'listening' || screen === 'idle',
    // On silence prompt
    () => {
      setShowSilencePrompt(true)
      addMessage('agent', "Still there? Take your time.")
    },
    // On silence end (call dropped)
    () => {
      setScreen('error')
      setError('The call ended due to inactivity. Your report was not submitted.')
    },
  )

  useEffect(() => {
    if (searchParams.get("voicePreview") !== "true") {
      navigate("/home", { replace: true })
    }
  }, [searchParams, navigate])

  // Sync orb state to screen
  useEffect(() => {
    const stateMap: Record<Screen, 'idle' | 'listening' | 'thinking' | 'speaking'> = {
      idle: 'idle',
      listening: 'listening',
      thinking: 'thinking',
      speaking: 'speaking',
      confirmation: 'idle',
      submitted: 'idle',
      error: 'idle',
    }
    setOrbState(stateMap[screen] ?? 'idle')
  }, [screen])

  // Initialize speech amplitude when speaking starts
  useEffect(() => {
    if (screen === 'speaking') {
      startSpeechCapture()
    } else {
      stopSpeechCapture()
    }
  }, [screen, startSpeechCapture, stopSpeechCapture])

  // Handle mic setup when entering listening state
  useEffect(() => {
    if (screen === 'listening' && !micInitialized) {
      startMic()
    }
  }, [screen, micInitialized, startMic])

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, interimTranscript])

  // Barge-in: detect when user starts speaking during TTS, interrupt
  const setupBargeIn = useCallback(() => {
    if (!micInitialized) return

    let animationFrame: number
    let lastAmplitude = 0

    const checkBargeIn = () => {
      // If we're speaking and suddenly get strong mic input, barge in
      if (screen === 'speaking' && micAmplitude > 0.15) {
        // Interrupt TTS
        synthRef.current.cancel()
        stopSpeechCapture()
        setScreen('listening')
        addMessage('caller', interimTranscript || '[interrupted]')
        resetSilence()
      }
      animationFrame = requestAnimationFrame(checkBargeIn)
    }

    animationFrame = requestAnimationFrame(checkBargeIn)

    return () => cancelAnimationFrame(animationFrame)
  }, [micInitialized, micAmplitude, screen, interimTranscript])

  // Start barge-in detection when speaking
  useEffect(() => {
    if (screen === 'speaking') {
      const cleanup = setupBargeIn()
      return cleanup
    }
  }, [screen, setupBargeIn])

  const addMessage = (speaker: "agent" | "caller", text: string) => {
    setMessages((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, speaker, text, timestamp: new Date() }])
    setShowSilencePrompt(false)
    resetSilence()
  }

  const speak = async (text: string): Promise<void> => {
    if (!synthRef.current) return

    return new Promise((resolve) => {
      synthRef.current.cancel()
      startSpeechCapture()

      const utterance = new SpeechSynthesisUtterance(text)
      utterance.rate = 0.95
      utterance.pitch = 1
      utterance.volume = 1

      utterance.onstart = () => setScreen('speaking')
      utterance.onend = () => {
        setScreen('listening')
        stopSpeechCapture()
        resolve()
      }
      utterance.onerror = () => {
        setScreen('listening')
        stopSpeechCapture()
        resolve()
      }

      synthRef.current.speak(utterance)
    })
  }

  const startRecognition = async () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setError("Speech recognition is not supported in this browser. Please use Chrome or Edge.")
      setScreen('error')
      return
    }

    // Start mic and wait for permission
    await startMic()

    if (!hasPermission) {
      setScreen('error')
      setError(audioError || "Microphone access is required for voice reporting.")
      return
    }

    const recognition = new SpeechRecognition()
    recognition.continuous = false
    recognition.interimResults = true
    recognition.lang = "en-NG"

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interim = ""
      let final = ""
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript
        if (event.results[i].isFinal) {
          final += transcript
        } else {
          interim += transcript
        }
      }
      setInterimTranscript(interim)
      if (final) {
        handleUserInput(final.trim())
      }
    }

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (event.error === "no-speech") {
        handleUserInput("")
      } else if (event.error === "not-allowed") {
        setScreen('error')
        setError("Microphone access was denied. Please allow microphone access and try again.")
      } else if (event.error !== "aborted") {
        setError(`Microphone error: ${event.error}`)
      }
    }

    recognition.onend = () => {
      // Don't set listening to false here - we handle state transitions in conversation flow
      setInterimTranscript("")
    }

    recognitionRef.current = recognition
    recognition.start()
  }

  const stopRecognition = () => {
    if (recognitionRef.current) {
      recognitionRef.current.abort()
      recognitionRef.current = null
    }
    stopMic()
  }

  const advanceConversation = async (userText: string) => {
    addMessage("caller", userText)
    setShowSilencePrompt(false)
    resetSilence()

    const lower = userText.toLowerCase()

    switch (screen) {
      case "listening":
        // First message - greeting state
        if (lower.includes("no") || lower.includes("wrong number") || lower.includes("not calling")) {
          addMessage("agent", "Understood. This line is for filing Tarié civic reports. Please use the Tarié app for other account needs.")
          setScreen('idle')
          return
        }
        if (lower.includes("yes") || lower.includes("file") || lower.includes("report") || lower.includes("issue")) {
          setScreen('speaking')
          await speak("Thank you. I will ask a few short questions, then give you a reference ID.")
          addMessage("agent", "Thank you. I will ask a few short questions, then give you a reference ID.")
          setScreen('listening')
          await speak("What type of issue are you reporting: Infrastructure, Security, Health, Education, Emergency, or something else?")
          addMessage("agent", "What type of issue are you reporting: Infrastructure, Security, Health, Education, Emergency, or something else?")
          return
        }
        setScreen('speaking')
        await speak("I can help record a local issue and send it to the Tarié reporting system. Would you like to file a report now?")
        addMessage("agent", "I can help record a local issue and send it to the Tarié reporting system. Would you like to file a report now?")
        return

      case "thinking":
        // Category detection - transition to speaking then back to listening
        const category = classifyCategory(userText) || "Other"
        setLiveCategory(category)
        setScreen('speaking')
        await speak(`I heard this as a ${category} report. Please tell me what happened.`)
        addMessage("agent", `I heard this as a ${category} report. Please tell me what happened.`)
        setScreen('listening')
        return

      case "speaking":
        // Description collection - we were speaking, now collecting description
        setLiveDescription(userText)
        setScreen('speaking')
        await speak("I will try to match this call to your Tarié registration using your phone number. If the issue is not in your registered LGA, please tell me the state and LGA.")
        addMessage("agent", "I will try to match this call to your Tarié registration using your phone number. If the issue is not in your registered LGA, please tell me the state and LGA.")
        setScreen('listening')
        return

      default:
        return
    }
  }

  const handleUserInput = async (text: string) => {
    if (!text) {
      const repairPrompt = "I am sorry, I did not capture that clearly. Please say it again in a short sentence."
      addMessage("agent", repairPrompt)
      setScreen('speaking')
      await speak(repairPrompt)
      setScreen('listening')
      return
    }

    // Show thinking state while processing
    setScreen('thinking')
    await new Promise(r => setTimeout(r, 600))

    // Determine next step based on conversation progress
    if (!liveCategory && liveDescription) {
      // We have description, need category - actually let's restructure
    }

    // Barge-in detection: if user speaks during "speaking" state, we need to handle it
    // This is handled via the useEffect barge-in detection above
  }

  // Conversation flow with urgency tagging and zone status
  const runConversation = async () => {
    setError("")
    setReport(null)
    setShowSilencePrompt(false)
    resetSilence()

    setMessages([])
    setLiveCategory("")
    setLiveDescription("")
    setLiveLocation({})
    setReportReferenceId("")
    setReportLga("")
    setReportCategory("")
    setEditTranscript("")
    setIsUrgencyDetected(false)
    setCallerPhone(user?.phone ?? "+234 800 000 0000")

    // Fetch zone status on call start for urgency tagging
    if (user) {
      try {
        const zoneRes = await fetch(
          `/api/zones/?state=${encodeURIComponent(user.state)}&lga=${encodeURIComponent(user.lga)}`,
        )
        if (zoneRes.ok) {
          const zoneData = await zoneRes.json()
          setZoneStatus(zoneData.zoneStatus)
          setReportLga(user.lga)
          // If already in Critical zone, flag for visibility boost
          if (zoneData.zoneStatus === "Critical") {
            setIsUrgencyDetected(true)
          }
        } else {
          setReportLga(user.lga)
        }
      } catch {
        setReportLga(user.lga)
      }
    }

    // Step 2: Greeting
    setScreen('listening')
    await startRecognition()

    const greeting = "Hello, you have reached Tarié report intake. I can help you file a civic report. Are you calling to file a report?"
    addMessage("agent", greeting)

    setScreen('speaking')
    await speak(greeting)
    setScreen('listening')

    const response = await waitForUserInput(15000)
    if (!response) return // Call ended

    if (response.includes("no") || response.includes("wrong")) {
      addMessage("agent", "Understood. This line is for filing Tarié civic reports only.")
      setScreen('idle')
      return
    }

    // Step 3: Category
    setScreen('speaking')
    await speak("What type of issue are you reporting? It could be roads, safety, health, education, or something else.")
    addMessage("agent", "What type of issue are you reporting? It could be roads, safety, health, education, or something else.")
    setScreen('listening')

    const categoryInput = await waitForUserInput(10000)
    if (!categoryInput) return

    const category = classifyCategory(categoryInput) || "Other"
    setLiveCategory(category)

    setScreen('speaking')
    await speak(`I heard this as a ${category} report. Please tell me what happened.`)
    addMessage("agent", `I heard this as a ${category} report. Please tell me what happened.`)
    setScreen('listening')

    const descriptionInput = await waitForUserInput(20000)
    if (!descriptionInput) return

    setLiveDescription(descriptionInput)

    // Check urgency keywords in description
    setIsUrgencyDetected(detectUrgency(descriptionInput, languageCode))

    // Step 4: Location
    setScreen('speaking')
    await speak("I will try to match this call to your Tarié registration using your phone number. If the issue is not in your registered LGA, please tell me the state and LGA.")
    addMessage("agent", "I will try to match this call to your Tarié registration using your phone number. If the issue is not in your registered LGA, please tell me the state and LGA.")
    setScreen('listening')

    const locationInput = await waitForUserInput(10000)
    if (locationInput) {
      if (locationInput.toLowerCase().includes("register") || locationInput.toLowerCase().includes("my area")) {
        setLiveLocation({})
      } else {
        setLiveLocation({ raw: locationInput })
      }
    }

    // Go to confirmation screen instead of immediate submission
    setScreen('confirmation')
  }

  const waitForUserInput = (timeoutMs: number): Promise<string | null> => {
    return new Promise((resolve) => {
      const startTime = Date.now()
      const checkInterval = setInterval(() => {
        if (Date.now() - startTime > timeoutMs) {
          clearInterval(checkInterval)
          resolve(null)
        }
      }, 500)

      // Listen for new caller messages
      const handleNewMessage = () => {
        // This is a simplified approach - in real impl we'd track message IDs
      }

      // For the design proof, we resolve on next user input
      const originalHandleUserInput = handleUserInputRef.current
      handleUserInputRef.current = (text: string) => {
        clearInterval(checkInterval)
        resolve(text || null)
        // Restore after handling
        setTimeout(() => {
          handleUserInputRef.current = originalHandleUserInput
        }, 100)
      }
    })
  }

  // Ref to allow barge-in and external control of input handling
  const handleUserInputRef = useRef<(text: string) => void>((text: string) => {})

  // Simplified: just use a direct approach for user input
  const handleRecognitionResult = (text: string) => {
    addMessage("caller", text)
    setShowSilencePrompt(false)
    resetSilence()
    handleUserInputRef.current(text)
  }

  const submitReport = async () => {
    const payload: VoiceIntakePayload = {
      transcript: messages.filter((m) => m.speaker === "caller").map((m) => m.text).join(" "),
      extractedCategory: liveCategory,
      extractedDescription: editTranscript || liveDescription,
      callerPhoneNumber: callerPhone,
      location: liveLocation,
      providerMetadata: {
        provider: "in-app-demo",
        source: "voice-demo",
        urgencyFromZone: zoneStatus === "Critical",
      },
      languageCode: languageCode,
      zoneStatusAtCallStart: zoneStatus ?? undefined,
      urgencyFlag: isUrgencyDetected,
    }

    try {
      setScreen('thinking')

      const res = await fetch(VOICE_INTAKE_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        throw new Error(body?.error ?? `The endpoint responded with status ${res.status}.`)
      }

      const data = (await res.json()) as {
        referenceId: string
        matchedCitizen: boolean
        category: DashboardReportCategory
        severity: ReportSeverity
        estimatedLgaZoneStatus: LgaZoneStatus
        urgencyFlag: boolean
        zoneStatusAtTimeOfReport: LgaZoneStatus
        notificationQueued: boolean
      }

      setReportReferenceId(data.referenceId)
      setReportLga(user?.lga || "your local government")
      setReportCategory(data.category)

      // Show urgency feedback if needed
      if (data.urgencyFlag) {
        addMessage("agent", `I've flagged this as urgent based on your report. Local officials will see it first.`)
      }

      setScreen('speaking')
      const closing = `Your report has been received. Your reference ID is ${chunkReferenceId(data.referenceId)}. It has been assigned to ${data.category} with ${data.severity} urgency.`
      addMessage("agent", closing)
      await speak(closing)
      await syncRemoteReports()

      setScreen('submitted')
    } catch (submitError) {
      setScreen('error')
      setError(
        submitError instanceof Error
          ? submitError.message
          : "The report could not be submitted."
      )
    }
  }

  const handleSaveEdit = () => {
    submitReport()
  }

  const handleAddMore = () => {
    setScreen('listening')
    startRecognition()
  }

  const handleRetry = () => {
    setError("")
    startRecognition()
  }

  const handleBack = () => {
    stopRecognition()
    synthRef.current.cancel()
    setReport(null)
    setReportReferenceId('')
    setReportLga('')
    setReportCategory('')
    setMessages([])
    setLiveCategory('')
    setLiveDescription('')
    setLiveLocation({})
    setScreen('idle')
    navigate("/reports")
  }

  const handleMicToggle = () => {
    if (screen === 'listening' || screen === 'idle') {
      setScreen('listening')
      startRecognition()
    } else {
      setScreen('idle')
      stopRecognition()
    }
  }

  // Helper function to render appropriate content based on screen state
  const renderContent = () => {
    switch (screen) {
      case 'idle':
        return renderIdle()
      case 'listening':
        return renderLiveCall()
      case 'thinking':
        return renderLiveCall()
      case 'speaking':
        return renderLiveCall()
      case 'confirmation':
        return renderConfirmation()
      case 'submitted':
        return renderSubmitted()
      case 'error':
        return renderError()
      case 'consent':
        return renderConsent()
      default:
        return renderIdle()
    }
  }

  const renderIdle = () => (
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
        <Button onClick={runConversation} className="w-full h-12 rounded-xl gap-2">
          <Mic size={18} />
          Start Voice Report
        </Button>
      </div>

      {/* Design proof: Manual toggle buttons */}
      <div className="flex flex-col gap-2">
        <p className="text-xs text-muted-foreground uppercase tracking-wider">Design Mode - Toggle States</p>
        <div className="grid grid-cols-2 gap-2">
          <Button size="sm" onClick={() => { setOrbState('idle'); setScreen('idle') }} className="h-10 text-xs">Idle</Button>
          <Button size="sm" onClick={() => { setOrbState('listening'); setScreen('listening') }} className="h-10 text-xs" variant="outline">Listening</Button>
          <Button size="sm" onClick={() => { setOrbState('thinking'); setScreen('thinking') }} className="h-10 text-xs" variant="outline">Thinking</Button>
          <Button size="sm" onClick={() => { setOrbState('speaking'); setScreen('speaking') }} className="h-10 text-xs" variant="outline">Speaking</Button>
        </div>
      </div>
    </section>
  )

  const renderLiveCall = () => (
    <div className="space-y-3 flex-1">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Live transcript</p>
        <Button variant="ghost" size="icon" className="shrink-0" onClick={handleBack} aria-label="End call">
          <MicOff size={16} />
        </Button>
      </div>

      <div className="space-y-2 max-h-[50vh] overflow-y-auto no-scrollbar pr-1">
        <AnimatePresence initial={false}>
          {messages.map((msg, i) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ delay: i * 0.03 }}
              className={`flex ${msg.speaker === "caller" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] px-3.5 py-2.5 rounded-[20px] border border-border/50 ${
                  msg.speaker === "caller" ? "bg-primary text-primary-foreground" : "bg-white border-border"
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
                  <motion.p
                    className={`text-sm mt-1 leading-relaxed ${
                      msg.speaker === "caller" ? "text-primary-foreground" : ""
                    }`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                  >
                    {msg.text}
                  </motion.p>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {interimTranscript && (
          <div className="flex justify-end">
            <div className="max-w-[85%] px-3.5 py-2.5 rounded-[20px] bg-primary/80 text-primary-foreground">
              <p className="text-sm leading-relaxed italic opacity-80">{interimTranscript}</p>
            </div>
          </div>
        )}

        {showSilencePrompt && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex justify-start"
          >
            <div className="max-w-[85%] px-3.5 py-2.5 rounded-[20px] bg-amber-50 border border-amber-200">
              <p className="text-xs text-amber-800">Still there? Take your time.</p>
            </div>
          </motion.div>
        )}
      </div>

      {/* Animated orb */}
      <AnimatedOrb state={orbState} amplitude={orbAmplitude} />

      <div ref={messagesEndRef} />
    </div>
  )

  const renderConfirmation = () => {
    const selectedCategory = liveCategory || "Other"
    const transcript = messages.filter(m => m.speaker === "caller").map(m => m.text).join(" ")

    return (
      <div className="space-y-4 flex-1">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-foreground">Confirm Your Report</h2>
          <Button variant="ghost" size="icon" className="shrink-0" onClick={() => setScreen('listening')}>
            <ArrowLeft size={16} />
          </Button>
        </div>

        <div className="space-y-3">
          {/* Urgency / Zone status indicator */}
          {isUrgencyDetected && (
            <div className="rounded-2xl bg-destructive/10 border border-destructive/30 p-4 flex items-start gap-3">
              <AlertCircle size={18} className="text-destructive mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-destructive">Urgent report</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {zoneStatus === "Critical"
                    ? "Your area is currently in a critical zone. This will be prioritized."
                    : "Urgency keywords detected in your report. This will be prioritized."}
                </p>
              </div>
            </div>
          )}

          {!isUrgencyDetected && zoneStatus === "Elevated" && (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 flex items-start gap-3">
              <AlertCircle size={18} className="text-amber-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-800">Elevated zone</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Your area is currently elevated. Reports still get a visibility boost.
                </p>
              </div>
            </div>
          )}

          {/* Category - editable */}
          <div className="glass-card-strong rounded-2xl p-3">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Category</label>
            <p className="text-sm font-medium text-foreground mt-1">{selectedCategory}</p>
            <button
              onClick={() => {
                const idx = CITIZEN_REPORT_CATEGORIES.findIndex(c => c.value === selectedCategory)
                const next = (idx + 1) % CITIZEN_REPORT_CATEGORIES.length
                setLiveCategory(CITIZEN_REPORT_CATEGORIES[next].value)
              }}
              className="text-xs text-primary underline-offset-4 hover:underline mt-1"
            >
              Tap to cycle
            </button>
          </div>

          {/* Zone/Ward - auto-filled */}
          <div className="glass-card-strong rounded-2xl p-3">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Location</label>
            <p className="text-sm font-medium text-foreground mt-1">
              {user?.lga ? `${user.lga}, ${user.state}` : reportLga || "Lagos, Nigeria"}
            </p>
            <p className="text-xs text-muted-foreground">Auto-filled from your profile</p>
            {zoneStatus && (
              <div className="mt-2 flex items-center gap-2">
                <div
                  className={`w-2 h-2 rounded-full ${
                    zoneStatus === "Critical" ? "bg-red-500" :
                    zoneStatus === "Elevated" ? "bg-amber-500" :
                    "bg-green-500"
                  }`}
                />
                <span className="text-xs text-muted-foreground">
                  Zone: {zoneStatus === "Critical" ? "Critical (Red)" : zoneStatus === "Elevated" ? "Elevated (Yellow)" : "Stable (Green)"}
                </span>
              </div>
            )}
          </div>

          {/* Full transcript - editable */}
          <div className="glass-card-strong rounded-2xl p-3">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Transcript</label>
            <Textarea
              value={editTranscript || transcript}
              onChange={(e) => setEditTranscript(e.target.value)}
              placeholder="Edit your report details..."
              className="min-h-[120px] bg-background/50 rounded-xl text-sm mt-1"
            />
          </div>

          {/* Urgency flag (if triggered by content analysis) */}
          {(isUrgencyDetected || transcript.toLowerCase().includes('emergency') || transcript.toLowerCase().includes('fire') || transcript.toLowerCase().includes('flooded')) && (
            <div className="glass-card-strong rounded-2xl p-3 border border-amber-500/30">
              <div className="flex items-center gap-2">
                <AlertCircle size={16} className="text-amber-500" />
                <span className="text-xs font-semibold text-amber-700">Urgency flagged</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                This report contains urgent keywords and will be prioritized for review.
              </p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <Button variant="outline" className="h-12 rounded-xl" onClick={() => setScreen('listening')}>
            Add more
          </Button>
          <Button className="h-12 rounded-xl" onClick={handleSaveEdit}>
            Submit report
          </Button>
        </div>
      </div>
    )
  }

  const renderSubmitted = () => (
    <div className="flex flex-col items-center justify-center flex-1 py-8">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', duration: 0.5 }}
        className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-6"
      >
        <CheckCircle2 size={40} className="text-primary" />
      </motion.div>

      <h2 className="text-xl font-bold text-foreground mb-2">Report Submitted</h2>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="text-center mb-6"
      >
        <p className="text-sm text-muted-foreground mb-2">Reference ID</p>
        <p className="font-mono text-lg font-bold text-foreground">
          {chunkReferenceId(reportReferenceId)}
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="text-center mb-6"
      >
        <p className="text-sm font-medium text-foreground">
          Your report has been sent to the {reportLga || user?.lga || "local government"} office.
        </p>
        {isUrgencyDetected && (
          <p className="text-xs text-destructive mt-1">
            Urgent report flagged — prioritized for review
          </p>
        )}
        {!isUrgencyDetected && zoneStatus === "Elevated" && (
          <p className="text-xs text-amber-600 mt-1">
            Zone elevated (Yellow) — visibility boost applied
          </p>
        )}
        <p className="text-xs text-muted-foreground mt-1">
          Officials will review and respond to your report.
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="w-full mb-4"
      >
        <Button
          onClick={() => navigate("/ongoing")}
          className="w-full h-12 rounded-xl gap-2"
        >
          View in Ongoing
          <ExternalLink size={16} />
        </Button>
      </motion.div>

      <motion.button
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        onClick={() => setScreen('listening')}
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        File another report
      </motion.button>
    </div>
  )

  const renderConsent = () => (
    <div className="flex flex-col items-center justify-center flex-1 py-8">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-6"
      >
        <ShieldAlert size={40} className="text-primary" />
      </motion.div>

      <h2 className="text-xl font-bold text-foreground mb-4 text-center">
        Voice Data Consent
      </h2>

      <div className="rounded-2xl bg-background/60 border border-border p-4 mb-6">
        <p className="text-sm text-muted-foreground leading-relaxed">
          To use voice reporting, you must consent to voice data retention.
          Your words are converted to text, processed by an AI assistant, and stored in-country.
          No raw recordings are retained unless you explicitly consent to improve support for under-served languages.
        </p>
      </div>

      <div className="flex gap-3">
        <Button variant="outline" className="h-12 rounded-xl flex-1" onClick={handleBack}>
          Not now
        </Button>
        <Button className="h-12 rounded-xl flex-1" onClick={() => setScreen('idle')}>
          I consent
        </Button>
      </div>
    </div>
  )

  const renderError = () => (
    <div className="flex flex-col items-center justify-center flex-1 py-8">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mb-4"
      >
        <AlertCircle size={32} className="text-destructive" />
      </motion.div>

      <h2 className="text-lg font-bold text-foreground mb-2">Something went wrong</h2>

      <p className="text-sm text-muted-foreground text-center max-w-xs mb-6">
        {error || "The call could not be completed."}
      </p>

      <div className="flex gap-3">
        <Button variant="outline" className="h-10" onClick={handleBack}>
          Back to Reports
        </Button>
        <Button className="h-10" onClick={handleRetry}>
          Try Again
        </Button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-background pb-24 flex flex-col">
      {/* Full-bleed immersive background layer */}
      <div className="absolute inset-0 z-0 bg-gradient-to-br from-amber-800 via-amber-600 to-amber-400 opacity-20 pointer-events-none">
        <div className="relative w-full h-full">
          <div className="absolute inset-0 bg-gradient-to-br from-amber-900 to-amber-700 opacity-10 pointer-events-none" />
        </div>
      </div>

      <div className="bg-gradient-to-br from-primary/5 via-background to-accent/5 px-5 pt-12 pb-4">
        <button
          type="button"
          onClick={handleBack}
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
            <Badge
              variant={screen === 'error' ? 'destructive' : screen === 'listening' ? 'default' : screen === 'speaking' ? 'secondary' : 'outline'}
              className="text-[9px]"
            >
              {screen === 'error'
                ? 'Error'
                : screen === 'listening'
                  ? 'Listening'
                  : screen === 'speaking'
                    ? 'Speaking'
                    : screen === 'thinking'
                      ? 'Thinking'
                      : screen === 'submitted'
                        ? 'Complete'
                        : 'Idle'}
            </Badge>
          </div>
        </div>
      </div>

      <div className="px-5 pt-4 space-y-4 flex-1 flex flex-col">
        {renderContent()}
      </div>

      <BottomNav />
    </div>
  )
}

export default VoiceDemoPage

declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognition
    webkitSpeechRecognition: new () => SpeechRecognition
  }
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: (event: SpeechRecognitionEvent) => void
  onerror: (event: SpeechRecognitionErrorEvent) => void
  onend: () => void
  onstart: () => void
  start(): void
  stop(): void
  abort(): void
}

interface SpeechRecognitionEvent extends Event {
  resultIndex: number
  results: SpeechRecognitionResultList
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string
}

interface SpeechRecognitionResultList {
  length: number
  [index: number]: SpeechRecognitionResult
}

interface SpeechRecognitionResult {
  isFinal: boolean
  length: number
  [index: number]: SpeechRecognitionAlternative
}

interface SpeechRecognitionAlternative {
  transcript: string
  confidence: number
}
