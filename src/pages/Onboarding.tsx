import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useApp } from "@/context/AppContext";
import { COUNTRIES } from "@/data/mockData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChevronRight, ChevronLeft, MapPin, User, Globe, Building, Phone, Search, Check, Navigation } from "lucide-react";

type AuthMode = "signin" | "signup";
const onboardingSteps = ["auth", "name", "country", "state", "lga", "ward"] as const;

// Wards are generated per-LGA since the dataset only carries LGAs.
const WARDS_PER_LGA = 12;
const generateWards = (lga: string) =>
  Array.from({ length: WARDS_PER_LGA }, (_, i) => `${lga} — Ward ${i + 1}`);

const Onboarding = () => {
  const [authMode, setAuthMode] = useState<AuthMode>("signup");
  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [country, setCountry] = useState("");
  const [state, setState] = useState("");
  const [lga, setLga] = useState("");
  const [ward, setWard] = useState("");
  const [countrySearch, setCountrySearch] = useState("");
  const [stateSearch, setStateSearch] = useState("");
  const [lgaSearch, setLgaSearch] = useState("");
  const [wardSearch, setWardSearch] = useState("");
  const navigate = useNavigate();
  const { setUser, setIsOnboarded } = useApp();

  const selectedCountry = COUNTRIES.find((c) => c.name === country);
  const selectedState = selectedCountry?.states.find((s) => s.name === state);
  const filteredCountries = COUNTRIES.filter((c) =>
    c.name.toLowerCase().includes(countrySearch.toLowerCase())
  );
  const filteredStates = selectedCountry?.states.filter((s) =>
    s.name.toLowerCase().includes(stateSearch.toLowerCase())
  ) || [];
  const filteredLgas = selectedState?.lgas.filter((l) =>
    l.toLowerCase().includes(lgaSearch.toLowerCase())
  ) || [];
  const wardOptions = lga ? generateWards(lga) : [];
  const filteredWards = wardOptions.filter((w) =>
    w.toLowerCase().includes(wardSearch.toLowerCase())
  );

  const LAST_STEP = 5;

  const canProceed = () => {
    if (step === 0) return phone.replace(/\D/g, "").length >= 10;
    if (step === 1) return name.trim().length >= 2;
    if (step === 2) return country !== "";
    if (step === 3) return state !== "";
    if (step === 4) return lga !== "";
    if (step === 5) return ward !== "";
    return false;
  };

  const completeOnboarding = (wardValue: string) => {
    setUser({
      id: normalizeUserId(phone),
      name,
      phone,
      country,
      state,
      lga,
      ward: wardValue || undefined,
      joinedDate: new Date().toLocaleDateString(),
    });
    setIsOnboarded(true);
    navigate("/home");
  };

  const handleNext = () => {
    if (step === 0 && authMode === "signin") {
      setUser({
        id: normalizeUserId(phone),
        name: "User",
        phone,
        country: "Nigeria",
        state: "Lagos",
        lga: "Ikeja",
        ward: "Ikeja — Ward 1",
        joinedDate: new Date().toLocaleDateString(),
      });
      setIsOnboarded(true);
      navigate("/home");
      return;
    }
    if (step < LAST_STEP) {
      setStep(step + 1);
    } else {
      completeOnboarding(ward);
    }
  };

  const handleSkipWard = () => {
    setWard("");
    completeOnboarding("");
  };

  const handleBack = () => {
    if (step > 0) setStep(step - 1);
  };

  const totalSteps = authMode === "signin" ? 1 : 6;

  // Steps with scrollable lists need pinned button
  const isListStep = step === 2 || step === 3 || step === 4 || step === 5;

  return (
    <div className="h-screen bg-background flex flex-col relative">
      {/* Top bar */}
      <div className="px-6 pt-8 pb-2 flex items-center gap-3 flex-shrink-0">
        <div>
          <h2 className="text-base font-bold text-foreground leading-none">Taré</h2>
          <p className="text-[9px] text-muted-foreground tracking-widest uppercase">Development Reimagined</p>
        </div>
      </div>

      {/* Progress (only for signup) */}
      {authMode === "signup" && (
        <div className="px-6 pt-4 pb-2 flex-shrink-0">
          <div className="flex gap-1.5">
            {Array.from({ length: totalSteps }).map((_, i) => (
              <div
                key={i}
                className={`h-1 flex-1 rounded-full transition-all duration-500 ${
                  i <= step ? "bg-primary" : "bg-muted"
                }`}
              />
            ))}
          </div>
        </div>
      )}

      {/* Back button */}
      {step > 0 && (
        <button onClick={handleBack} className="px-6 py-2 self-start flex items-center gap-1 text-muted-foreground text-sm flex-shrink-0">
          <ChevronLeft size={16} /> Back
        </button>
      )}

      {/* Content area - scrollable */}
      <div className="flex-1 overflow-hidden flex flex-col min-h-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${authMode}-${step}`}
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            transition={{ duration: 0.25 }}
            className={`flex-1 px-6 flex flex-col min-h-0 ${isListStep ? 'overflow-hidden' : 'overflow-y-auto'}`}
          >
            {/* Step 0: Auth */}
            {step === 0 && (
              <div className="flex-1 flex flex-col">
                <div className="py-6">
                  <h1 className="text-2xl font-bold text-foreground">
                    {authMode === "signin" ? "Welcome Back!" : "Create Account"}
                  </h1>
                  <p className="text-muted-foreground mt-1 text-sm">
                    {authMode === "signin"
                      ? "Sign in to continue engaging with your community"
                      : "Join the movement for transparent governance"}
                  </p>
                </div>

                <div className="space-y-4 flex-1">
                  <div>
                    <label className="text-sm font-semibold text-foreground mb-2 block">Mobile Number</label>
                    <div className="relative">
                      <Phone size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        type="tel"
                        placeholder="+234 800 000 0000"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="h-14 pl-12 bg-card rounded-2xl border-border text-base"
                        autoFocus
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-2">We'll send you a verification code via SMS</p>
                  </div>

                  {authMode === "signup" && (
                    <div className="rounded-2xl bg-primary/5 border border-primary/10 p-4">
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        📧 To <span className="font-semibold text-foreground">vote</span> or <span className="font-semibold text-foreground">propose</span>, you'll verify your identity with an email address later.
                      </p>
                    </div>
                  )}

                  <div className="flex items-center gap-3 py-2">
                    <div className="flex-1 h-px bg-border" />
                    <span className="text-xs text-muted-foreground font-medium">OR</span>
                    <div className="flex-1 h-px bg-border" />
                  </div>

                  <button className="w-full h-14 rounded-2xl border border-border bg-card flex items-center justify-center gap-3 text-sm font-semibold text-foreground hover:bg-muted transition-colors">
                    <svg width="20" height="20" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                    Continue with Google
                  </button>

                  <button className="w-full h-14 rounded-2xl border border-border bg-card flex items-center justify-center gap-3 text-sm font-semibold text-foreground hover:bg-muted transition-colors">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>
                    Continue with Apple
                  </button>
                </div>

                <div className="py-6 text-center">
                  <span className="text-sm text-muted-foreground">
                    {authMode === "signin" ? "Don't have an Account? " : "Already have an Account? "}
                  </span>
                  <button
                    onClick={() => setAuthMode(authMode === "signin" ? "signup" : "signin")}
                    className="text-sm font-bold text-primary"
                  >
                    {authMode === "signin" ? "Sign Up" : "Sign In"}
                  </button>
                </div>
              </div>
            )}

            {/* Step 1: Name */}
            {step === 1 && (
              <>
                <div className="py-6">
                  <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                    <User className="text-primary" size={28} />
                  </div>
                  <h1 className="text-2xl font-bold text-foreground">What's your name?</h1>
                  <p className="text-muted-foreground mt-1 text-sm">Let's get to know you</p>
                </div>
                <Input
                  placeholder="Enter your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="text-lg h-14 bg-card rounded-2xl"
                  autoFocus
                />
              </>
            )}

            {/* Step 2: Country */}
            {step === 2 && (
              <div className="flex flex-col min-h-0 flex-1">
                <div className="py-6 flex-shrink-0">
                  <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                    <Globe className="text-primary" size={28} />
                  </div>
                  <h1 className="text-2xl font-bold text-foreground">Select your country</h1>
                  <p className="text-muted-foreground mt-1 text-sm">We'll show you relevant civic info</p>
                </div>
                <div className="relative flex-shrink-0 mb-3">
                  <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search country..."
                    value={countrySearch}
                    onChange={(e) => setCountrySearch(e.target.value)}
                    className="h-12 pl-11 bg-card rounded-2xl"
                    autoFocus
                  />
                </div>
                <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 pb-2">
                  {filteredCountries.map((c) => (
                    <button
                      key={c.code}
                      onClick={() => { setCountry(c.name); setState(""); setLga(""); setStateSearch(""); setLgaSearch(""); }}
                      className={`w-full text-left px-4 py-3.5 rounded-2xl transition-all flex items-center justify-between ${
                        country === c.name ? "bg-primary text-primary-foreground" : "bg-card hover:bg-muted border border-border"
                      }`}
                    >
                      <span className="font-medium">{c.name}</span>
                      {country === c.name && <Check size={18} />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Step 3: State */}
            {step === 3 && selectedCountry && (
              <div className="flex flex-col min-h-0 flex-1">
                <div className="py-6 flex-shrink-0">
                  <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                    <Building className="text-primary" size={28} />
                  </div>
                  <h1 className="text-2xl font-bold text-foreground">Select your state</h1>
                  <p className="text-muted-foreground mt-1 text-sm">Narrow down to your region</p>
                </div>
                <div className="relative flex-shrink-0 mb-3">
                  <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search state..."
                    value={stateSearch}
                    onChange={(e) => setStateSearch(e.target.value)}
                    className="h-12 pl-11 bg-card rounded-2xl"
                    autoFocus
                  />
                </div>
                <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 pb-2">
                  {filteredStates.map((s) => (
                    <button
                      key={s.name}
                      onClick={() => { setState(s.name); setLga(""); setLgaSearch(""); }}
                      className={`w-full text-left px-4 py-3.5 rounded-2xl transition-all flex items-center justify-between ${
                        state === s.name ? "bg-primary text-primary-foreground" : "bg-card hover:bg-muted border border-border"
                      }`}
                    >
                      <span className="font-medium">{s.name}</span>
                      {state === s.name && <Check size={18} />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Step 4: LGA */}
            {step === 4 && selectedState && (
              <div className="flex flex-col min-h-0 flex-1">
                <div className="py-6 flex-shrink-0">
                  <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                    <MapPin className="text-primary" size={28} />
                  </div>
                  <h1 className="text-2xl font-bold text-foreground">Select your LGA</h1>
                  <p className="text-muted-foreground mt-1 text-sm">Almost there! Pick your local government</p>
                </div>
                <div className="relative flex-shrink-0 mb-3">
                  <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search LGA..."
                    value={lgaSearch}
                    onChange={(e) => setLgaSearch(e.target.value)}
                    className="h-12 pl-11 bg-card rounded-2xl"
                    autoFocus
                  />
                </div>
                <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 pb-2">
                  {filteredLgas.map((l) => (
                    <button
                      key={l}
                      onClick={() => { setLga(l); setWard(""); setWardSearch(""); }}
                      className={`w-full text-left px-4 py-3.5 rounded-xl transition-all flex items-center justify-between ${
                        lga === l ? "bg-primary text-primary-foreground" : "bg-card hover:bg-muted border border-border"
                      }`}
                    >
                      <span className="font-medium">{l}</span>
                      {lga === l && <Check size={18} />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Step 5: Ward */}
            {step === 5 && lga && (
              <div className="flex flex-col min-h-0 flex-1">
                <div className="py-6 flex-shrink-0">
                  <div className="w-14 h-14 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-4">
                    <Navigation className="text-primary" size={26} />
                  </div>
                  <p className="label-eyebrow mb-2">{lga} · Local Government Area</p>
                  <h1 className="text-2xl font-semibold text-foreground tracking-tight">Select your ward</h1>
                  <p className="text-muted-foreground mt-1 text-sm">Pinpoint your constituency for hyper-local signal</p>
                </div>
                <div className="relative flex-shrink-0 mb-3">
                  <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search ward..."
                    value={wardSearch}
                    onChange={(e) => setWardSearch(e.target.value)}
                    className="h-12 pl-11 bg-card rounded-xl"
                    autoFocus
                  />
                </div>
                <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 pb-2">
                  {filteredWards.map((w) => (
                    <button
                      key={w}
                      onClick={() => setWard(w)}
                      className={`w-full text-left px-4 py-3.5 rounded-xl transition-all flex items-center justify-between ${
                        ward === w ? "bg-primary text-primary-foreground" : "bg-card hover:bg-muted border border-border"
                      }`}
                    >
                      <span className="font-medium tabular-nums">{w}</span>
                      {ward === w && <Check size={18} />}
                    </button>
                  ))}
                </div>
                <div className="pt-3 pb-1 flex-shrink-0 text-center">
                  <button
                    onClick={handleSkipWard}
                    className="text-sm font-medium text-primary underline-offset-4 hover:underline focus-ring rounded"
                  >
                    I don't know my ward → Skip this step
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Pinned CTA button */}
      <div className="px-6 pb-8 pt-4 flex-shrink-0 bg-background border-t border-border/50">
        <Button
          onClick={handleNext}
          disabled={!canProceed()}
          className="w-full h-14 text-base font-semibold rounded-xl"
          size="lg"
        >
          {step === 0
            ? authMode === "signin" ? "Sign In" : "Continue"
            : step === LAST_STEP ? "Get Started" : "Continue"}
          <ChevronRight size={18} className="ml-1" />

        </Button>
      </div>
    </div>
  );
};

function normalizeUserId(phone: string) {
  return `citizen-${phone.replace(/\D/g, "")}`;
}

export default Onboarding;
