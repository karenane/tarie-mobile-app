import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const slides = [
  {
    image: "/images/splash-1.png",
    title: "Bridging the Gap",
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

  const next = () => {
    if (current < lastIndex) setCurrent(current + 1);
    else onComplete();
  };

  return (
    <div className="h-full bg-background flex flex-col">
      <AnimatePresence mode="wait">
        <motion.div
          key={current}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.35, ease: "easeInOut" }}
          className="flex-1 flex flex-col min-h-0"
        >
          {/* Hero image — reduced height, clean sharp edge, no fade */}
          <div className="relative h-[30%] overflow-hidden">
            <motion.img
              key={current}
              src={slides[current].image}
              alt={slides[current].title}
              className="w-full h-full object-cover"
              initial={{ scale: 1.1 }}
              animate={{ scale: 1 }}
              transition={{ duration: 8, ease: "linear" }}
            />
            <div className="absolute top-12 left-6 z-10" />
          </div>

          {/* Text + buttons — one cohesive block in lower half */}
          <div className="flex-1 flex flex-col items-center justify-center px-7 relative z-10">
            <motion.div
              key={`text-${current}`}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.6 }}
              className="text-center mb-6"
            >
              <p className="text-[11px] font-semibold tracking-[0.25em] uppercase mb-2 text-primary">
                Development Reimagined
              </p>
              <h1 className="text-[28px] font-bold leading-[1.1] tracking-tight text-foreground mb-2">
                {slides[current].title}
              </h1>
              <p className="text-muted-foreground leading-relaxed text-[15px] max-w-[300px] mx-auto mb-0">
                {slides[current].subtitle}
              </p>
            </motion.div>

            {/* Pagination dots */}
            <div className="flex justify-center gap-2 mb-4">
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
              className="mx-auto font-semibold text-sm"
              style={{
                backgroundColor: "hsl(145, 63%, 42%)",
                color: "white",
                width: "calc(100% - 4px)",
              }}
            >
              {current === 0 ? "Get Started" : current === lastIndex ? "Get Started" : "Next"}
              <ArrowRight size={16} className="ml-2" />
            </Button>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export default SplashScreen;
