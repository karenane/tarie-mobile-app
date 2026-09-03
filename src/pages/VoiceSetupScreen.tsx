import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, Check, Mic, User, Settings } from "lucide-react";
import { useApp } from "@/context/AppContext";
import BottomNav from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const EXPLAINER_CARDS = [
  "Tell us what's happening, in your own words.",
  "We'll read back what we heard before it's sent.",
  "Your report goes straight to your local government's dashboard.",
];

const ASSISTANT_PRESETS = ["Tarié", "Ada", "Efe", "Chidi"];

const LANGUAGES = [
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "pcm", label: "Nigerian Pidgin", nativeLabel: "Naijá" },
  { code: "yo", label: "Yoruba", nativeLabel: "Yorùbá" },
  { code: "ig", label: "Igbo", nativeLabel: "Igbo" },
  { code: "ha", label: "Hausa", nativeLabel: "Hausa" },
  { code: "ijaw", label: "Ijaw", nativeLabel: "Ijo" },
];

const VOICE_PERSONAS = [
  { value: "male", label: "Male", icon: User, description: "Deep, steady voice" },
  { value: "female", label: "Female", icon: Settings, description: "Clear, warm voice" },
];

const VoiceSetupScreen = () => {
  const navigate = useNavigate();
  const { user, setUser } = useApp();
  const [assistantName, setAssistantName] = useState("");
  const [language, setLanguage] = useState("");
  const [voicePersona, setVoicePersona] = useState<"male" | "female">("female");
  const [isFirstTime, setIsFirstTime] = useState(!user?.voiceSettings?.hasCompletedSetup);

  // Initialize form values from existing settings when editing
useEffect(() => {
    if (user?.voiceSettings) {
      setAssistantName(user.voiceSettings.assistantName);
      setLanguage(user.voiceSettings.language);
      setVoicePersona(user.voiceSettings.voicePersona as "male" | "female");
    }
  }, [user]);

  const currentSettings = user?.voiceSettings;

  const handleBack = () => {
    if (isFirstTime) {
      navigate("/reports");
    } else {
      navigate("/profile");
    }
  };

  const handleSave = () => {
    if (!user) return;

    const newSettings = {
      hasCompletedSetup: true,
      assistantName: assistantName.trim(),
      language: language || LANGUAGES[0].code,
      voicePersona,
    };

    const updatedUser = {
      ...user,
      voiceSettings: newSettings,
    };

    setUser(updatedUser);

    if (isFirstTime) {
      navigate("/voice-demo?voicePreview=true");
    } else {
      navigate("/profile");
    }
  };

  const canSave = assistantName.trim().length > 0 && language.length > 0;

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="bg-gradient-to-br from-primary/5 via-background to-accent/5">
        <div className="px-5 pt-12 pb-4">
          <button
            type="button"
            onClick={handleBack}
            className="flex items-center gap-1 text-muted-foreground text-sm mb-4 focus-ring rounded"
          >
            <ChevronLeft size={16} /> {isFirstTime ? "Back to Report" : "Back to Profile"}
          </button>

          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-lg font-bold text-foreground">Voice Setup</h1>
              <p className="text-[10px] text-muted-foreground tracking-wide uppercase">
                {isFirstTime ? "One-time setup" : "Edit preferences"}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <Mic size={20} />
            </div>
          </div>
        </div>
      </div>

      <div className="px-5 pt-4 space-y-6">
        {/* Explainer Cards */}
        <section className="space-y-3" aria-label="How voice reporting works">
          {EXPLAINER_CARDS.map((card, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="glass-card-strong rounded-2xl p-4 flex items-center gap-3"
            >
              <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 text-primary">
                <Check size={16} />
              </div>
              <p className="text-sm font-medium text-foreground leading-relaxed">{card}</p>
            </motion.div>
          ))}
        </section>

        {/* Assistant Name */}
        <section className="space-y-3">
          <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
            Assistant Name
          </label>
          <p className="text-xs text-muted-foreground">
            What should the voice agent call itself when guiding you?
          </p>

          <div className="space-y-3">
            <Input
              value={assistantName}
              onChange={(e) => setAssistantName(e.target.value)}
              placeholder="Enter assistant name"
              className="h-12 bg-card rounded-2xl border-border text-base"
              autoFocus
            />

            <p className="text-xs text-muted-foreground">Or tap a preset:</p>
            <div className="flex flex-wrap gap-2">
              {ASSISTANT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAssistantName(preset)}
                  className={`px-4 py-2 rounded-full text-sm font-semibold transition-all border ${
                    assistantName === preset
                      ? "bg-primary text-primary-foreground border-primary"
                      : "glass-card text-muted-foreground border-border"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Language */}
        <section className="space-y-3">
          <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
            Language
          </label>
          <p className="text-xs text-muted-foreground">
            The voice agent will speak and understand in this language.
          </p>

          <div className="space-y-2" role="radiogroup" aria-label="Select language">
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguage(lang.code)}
                role="radio"
                aria-checked={language === lang.code}
                className={`w-full text-left px-4 py-3.5 rounded-2xl transition-all flex items-center justify-between ${
                  language === lang.code
                    ? "bg-primary text-primary-foreground"
                    : "glass-card-strong hover:bg-muted/50 border border-border"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      language === lang.code ? "border-primary-foreground" : "border-border"
                    }`}
                  >
                    {language === lang.code && (
                      <div className="w-2.5 h-2.5 rounded-full bg-primary-foreground" />
                    )}
                  </div>
                  <div>
                    <p className="font-medium">{lang.label}</p>
                    {lang.nativeLabel !== lang.label && (
                      <p className="text-[11px] opacity-70">{lang.nativeLabel}</p>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Voice Persona */}
        <section className="space-y-3">
          <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
            Voice
          </label>
          <p className="text-xs text-muted-foreground">
            Choose the voice persona for the agent.
          </p>

          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Select voice persona">
            {VOICE_PERSONAS.map((persona) => (
              <button
                key={persona.value}
                type="button"
                onClick={() => setVoicePersona(persona.value as "male" | "female")}
                role="radio"
                aria-checked={voicePersona === persona.value}
                className={`aspect-square rounded-2xl flex flex-col items-center justify-center gap-2 p-4 transition-all border-2 ${
                  voicePersona === persona.value
                    ? "bg-primary/10 border-primary"
                    : "glass-card-strong border-border hover:border-primary/30"
                }`}
              >
                <div
                  className={`w-16 h-16 rounded-full flex items-center justify-center ${
                    voicePersona === persona.value
                      ? "bg-primary"
                      : "bg-primary/10"
                  }`}
                >
                  <persona.icon
                    size={28}
                    className={
                      voicePersona === persona.value
                        ? "text-primary-foreground"
                        : "text-primary"
                    }
                  />
                </div>
                <p className={`font-bold ${voicePersona === persona.value ? "" : "text-foreground"}`}>
                  {persona.label}
                </p>
                <p className={`text-xs ${voicePersona === persona.value ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                  {persona.description}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* Primary CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="pt-4"
        >
          <Button
            onClick={handleSave}
            disabled={!canSave}
            className="w-full text-base font-semibold"
            size="lg"
          >
            Start voice report
          </Button>
        </motion.div>

        <div className="text-center text-xs text-muted-foreground pb-8">
          You can change these anytime in Profile → Voice Settings
        </div>
      </div>

      <BottomNav />
    </div>
  );
};

export default VoiceSetupScreen;