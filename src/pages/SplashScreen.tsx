import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import BottomNav from "@/components/BottomNav";

const slides = [
  {
    image: "/images/splash-1.png",
    title: "Bridge the Gap",
    subtitle: "Connecting citizens and government for transparent, accountable governance.",
  },
  {
    image: "/images/splash-2.png",
    title: "Propose & Verify",
    subtitle: "Submit development projects and verify government-led initiatives in your community.",
  },
  {
    image: "/images/splash-3.png",
    title: "Stay Informed",
    subtitle: "Access national updates, state memorandums, and real-time civic information.",
  },
  {
    image: "/images/splash-4.png",
    title: "Know Your Leaders",
    subtitle: "Access profiles of every government official, from ward leaders to the presidency.",
  },
];

interface Props {
  onComplete: () => void;
}

const SplashScreen = ({ onComplete }: Props) => {
  const [current, setCurrent] = useState(0);
  const [consentGiven, setConsentGiven] = useState(false);

  const lastIndex = slides.length - 1;

  const next = () => {
    if (current < lastIndex) setCurrent(current + 1);
    else if (current === lastIndex) {
      if (consentGiven) {
        onComplete();
      }
    }
  };

  // Last slide shows the consent card instead of a regular slide
  const isConsentSlide = current === lastIndex;

  return (
    <div className="h-full bg-[#0a0f0a] flex flex-col relative">
      <AnimatePresence mode="wait">
        {!isConsentSlide ? (
          <motion.div
            key={current}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.35, ease: "easeInOut" }}
            className="flex-1 flex flex-col min-h-0"
          >
            <div className="relative h-[45%] overflow-hidden">
              <motion.img
                key={current}
                src={slides[current].image}
                alt={slides[current].title}
                className="w-full h-full object-cover"
                initial={{ scale: 1.1 }}
                animate={{ scale: 1 }}
                transition={{ duration: 8, ease: "linear" }}
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#0a0f0a]/30 via-transparent to-[#0a0f0a]" />
              <div className="absolute top-12 left-6 z-10" />
            </div>

            <div className="flex-1 px-7 flex flex-col items-start justify-center relative z-10">
              <motion.div
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3, duration: 0.6 }}
              >
                <p className="text-[11px] font-semibold tracking-[0.25em] uppercase mb-3" style={{ color: "hsl(145, 63%, 42%)" }}>
                  Development Reimagined
                </p>
                <h1 className="text-[38px] font-bold leading-[1.1] tracking-tight text-white">
                  {slides[current].title}
                </h1>
                <p className="text-white/45 mt-3 leading-relaxed text-[15px] max-w-[300px]">
                  {slides[current].subtitle}
                </p>
              </motion.div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="consent"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.35, ease: "easeInOut" }}
            className="flex-1 flex flex-col min-h-0"
          >
            <div className="relative h-[45%] overflow-hidden">
              <motion.img
                src="/images/splash-4.png"
                alt="Know Your Leaders"
                className="w-full h-full object-cover"
                initial={{ scale: 1.1 }}
                animate={{ scale: 1 }}
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#0a0f0a]/30 via-transparent to-[#0a0f0a]" />
            </div>

            <div className="flex-1 px-7 flex flex-col items-start justify-center relative z-10">
              <motion.div
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3, duration: 0.6 }}
                className="w-full"
              >
                <h1 className="text-[38px] font-bold leading-[1.1] tracking-tight text-white mb-6">
                  Your Voice, Your Consent
                </h1>

                <div className="rounded-2xl bg-[#1a3a2a]/30 border border-[#c9a84c]/20 p-5 space-y-4 mb-6">
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-[#c9a84c] flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Check size={12} className="text-[#0a0f0a]" />
                    </div>
                    <p className="text-xs text-white/90 leading-relaxed">
                      When you use voice reporting, your words are converted to text by a speech-to-text provider (in-country processing), then processed by an AI assistant to understand your report. All data stays within Nigerian servers. No raw voice recordings are retained unless you explicitly consent below — and that is only for improving support for under-served languages like Ijaw.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 mb-6">
                  <input
                    type="checkbox"
                    id="voice-consent"
                    checked={consentGiven}
                    onChange={(e) => setConsentGiven(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-border bg-background/50 text-[#c9a84c] focus:ring-[#c9a84c] cursor-pointer flex-shrink-0"
                  />
                  <label htmlFor="voice-consent" className="text-sm text-white/80 leading-relaxed cursor-pointer">
                    I consent to voice data retention for improving voice recognition in under-served languages.
                  </label>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="px-7 pb-10 pt-4 flex items-center justify-between relative z-20 shrink-0">
        <div className="flex gap-2">
          {!isConsentSlide ? (
            slides.map((_, i) => (
              <motion.div
                key={i}
                className="h-1 rounded-full"
                animate={{
                  width: i === current ? 32 : 8,
                  backgroundColor: i === current ? "hsl(145, 63%, 42%)" : "rgba(255,255,255,0.15)",
                }}
                transition={{ duration: 0.4 }}
              />
            ))
          ) : (
            <motion.div
              className="h-1 rounded-full bg-[#c9a84c]"
              style={{ width: 32 }}
            />
          )}
        </div>

        <div className="flex items-center gap-4">
          {current < lastIndex && (
            <button
              onClick={onComplete}
              className="text-sm text-white/30 font-medium hover:text-white/50 transition-colors"
            >
              Skip
            </button>
          )}
          <button
            onClick={next}
            disabled={isConsentSlide && !consentGiven}
            className={`h-14 rounded-2xl px-8 font-semibold text-sm flex items-center gap-2 transition-all ${
              isConsentSlide && !consentGiven
                ? "opacity-40 cursor-not-allowed"
                : "hover:opacity-90"
            }`}
            style={{
              backgroundColor: "hsl(145, 63%, 32%)",
              color: "white",
            }}
          >
            {isConsentSlide ? "Get Started" : "Next"}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default SplashScreen;
