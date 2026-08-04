import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, X } from "lucide-react";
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
    subtitle: "Access profiles of every government official, from ward leaders to the presidency.",
  },
];

interface Props {
  onComplete: () => void;
}

const SplashScreen = ({ onComplete }: Props) => {
  const [current, setCurrent] = useState(0);

  const lastIndex = slides.length - 1;
  // Slides 1 and 2 are "second to last" — reduced image size and smaller text
  const reducedSlides = [1, 2];

  const next = () => {
    if (current < lastIndex) setCurrent(current + 1);
    else onComplete();
  };

  return (
    <div className="h-full bg-background flex flex-col">
      {/* Skip button — small pill at top-right */}
      <div className="absolute top-6 right-6 z-30">
        <Button
          variant="ghost"
          size="sm"
          className="h-8 px-3 rounded-full text-xs font-medium text-muted-foreground"
          onClick={onComplete}
        >
          Skip
        </Button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={current}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.35, ease: "easeInOut" }}
          className="flex-1 flex flex-col min-h-0"
        >
          {current === 0 ? (
            // First splash — hero screen (full-bleed)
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
              <div className="absolute inset-0 bg-gradient-to-b from-background/20 via-transparent to-background" />
              <div className="absolute top-12 left-6 z-10" />
            </div>
          ) : (
            // Subsequent slides — contained rounded-card
            <div className={`flex-1 flex flex-col items-center pt-12 ${reducedSlides.includes(current) ? "px-7" : "px-10"}`}>
              <motion.div
                key={current}
                initial={{ opacity: 0, scale: 1.05 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className={`rounded-2xl overflow-hidden shadow-md ${reducedSlides.includes(current) ? "w-full max-w-[280px]" : "w-full max-w-[320px]"}`}
              >
                <img
                  src={slides[current].image}
                  alt={slides[current].title}
                  className="w-full h-auto object-cover object-center"
                />
              </motion.div>
            </div>
          )}

          {/* Text — below the image for all slides */}
          <div className={`flex-1 flex flex-col items-center justify-center ${reducedSlides.includes(current) ? "px-7" : "px-10"}`}>
            <motion.div
              key={`text-${current}`}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.6 }}
              className="text-center"
            >
              {current === 0 ? (
                <p className="text-[11px] font-semibold tracking-[0.25em] uppercase mb-3 text-primary">
                  Development Reimagined
                </p>
              ) : null}
              <h1
                className={`font-bold leading-[1.1] tracking-tight text-foreground mb-3 ${
                  reducedSlides.includes(current) ? "text-[28px]" : "text-[38px]"
                }`}
              >
                {slides[current].title}
              </h1>
              <p
                className={`text-muted-foreground leading-relaxed mx-auto ${
                  reducedSlides.includes(current) ? "text-[13px] max-w-[260px]" : "text-[15px] max-w-[300px]"
                }`}
              >
                {slides[current].subtitle}
              </p>
            </motion.div>
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="px-7 pb-10 pt-4 flex flex-col gap-3">
        {/* Progress dots */}
        <div className="flex justify-center gap-2 mb-2">
          {slides.map((_, i) => (
            <motion.div
              key={i}
              className="h-1 rounded-full"
              animate={{
                width: i === current ? 32 : 8,
                backgroundColor: i === current ? "hsl(145, 63%, 42%)" : "hsl(0, 0%, 85%)",
              }}
              transition={{ duration: 0.4 }}
            />
          ))}
        </div>

        {/* Primary Large — main action */}
        <Button
          onClick={next}
          size="lg"
          className="w-full font-semibold text-sm"
          style={{
            backgroundColor: "hsl(145, 63%, 42%)",
            color: "white",
          }}
        >
          {current === lastIndex ? "Get Started" : "Next"}
          <ArrowRight size={16} className="ml-2" />
        </Button>
      </div>
    </div>
  );
};

export default SplashScreen;
