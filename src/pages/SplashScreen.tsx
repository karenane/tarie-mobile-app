import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronRight, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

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
    subtitle: "Access profiles of every government official — from ward leaders to the presidency.",
  },
];

interface Props {
  onComplete: () => void;
}

const SplashScreen = ({ onComplete }: Props) => {
  const [current, setCurrent] = useState(0);

  const lastIndex = slides.length - 1;

  const next = () => {
    if (current < lastIndex) setCurrent(current + 1);
    else onComplete();
  };

  return (
    <div className="h-screen bg-[#0a0f0a] flex flex-col relative overflow-hidden">
      <AnimatePresence mode="wait">
        <motion.div
          key={current}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6 }}
          className="flex-1 flex flex-col"
        >
          {/* Image area */}
          <div className="relative h-[58vh] overflow-hidden">
            <motion.img
              key={current}
              src={slides[current].image}
              alt={slides[current].title}
              className="w-full h-full object-cover"
              initial={{ scale: 1.1 }}
              animate={{ scale: 1 }}
              transition={{ duration: 8, ease: "linear" }}
            />
            {/* Dark gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-b from-[#0a0f0a]/30 via-transparent to-[#0a0f0a]" />
            
            {/* Logo at top */}
            <div className="absolute top-12 left-6 z-10">
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 px-7 -mt-4 flex flex-col relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.6 }}
            >
              <p className="text-[11px] font-semibold tracking-[0.25em] uppercase mb-3" style={{ color: "hsl(145, 63%, 42%)" }}>
                Development Reimagined
              </p>
              <h1 className="text-[38px] font-bold leading-[1.1] tracking-tight text-white" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
                {slides[current].title}
              </h1>
              <p className="text-white/45 mt-3 leading-relaxed text-[15px] max-w-[300px]">
                {slides[current].subtitle}
              </p>
            </motion.div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Bottom controls */}
      <div className="px-7 pb-10 pt-4 flex items-center justify-between relative z-20">
        <div className="flex gap-2">
          {slides.map((_, i) => (
            <motion.div
              key={i}
              className="h-1 rounded-full"
              animate={{
                width: i === current ? 32 : 8,
                backgroundColor: i === current ? "hsl(145, 63%, 42%)" : "rgba(255,255,255,0.15)",
              }}
              transition={{ duration: 0.4 }}
            />
          ))}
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
            className="h-14 rounded-2xl px-8 font-semibold text-sm flex items-center gap-2 transition-all"
            style={{
              backgroundColor: "hsl(145, 63%, 32%)",
              color: "white",
            }}
          >
            {current === lastIndex ? "Get Started" : "Next"}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default SplashScreen;
