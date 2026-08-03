import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MOCK_PROPOSALS } from "@/data/mockData";
import { Proposal } from "@/types";
import { Check, X, Clock, Plus, ChevronRight, Shield, AlertTriangle, ThumbsDown, MessageSquare } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type VoteAgainstStep = "confirm" | "reason" | "review";

const OngoingPage = () => {
  const [proposals, setProposals] = useState<Proposal[]>(MOCK_PROPOSALS);
  const [votedIds, setVotedIds] = useState<Set<string>>(new Set());
  const [confirmAgainst, setConfirmAgainst] = useState<string | null>(null);
  const [voteStep, setVoteStep] = useState<VoteAgainstStep>("confirm");
  const [reason, setReason] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");

  const reasonCategories = [
    "Budget concerns",
    "Environmental impact",
    "Better alternatives exist",
    "Not a priority",
    "Lack of transparency",
    "Other",
  ];

  const handleVote = (id: string, voteFor: boolean) => {
    if (votedIds.has(id)) return;
    setVotedIds((prev) => new Set(prev).add(id));
    setProposals((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              votesFor: voteFor ? p.votesFor + 1 : p.votesFor,
              votesAgainst: !voteFor ? p.votesAgainst + 1 : p.votesAgainst,
              totalVotes: p.totalVotes + 1,
            }
          : p
      )
    );
  };

  const handleVoteAgainstClick = (id: string) => {
    setReason("");
    setSelectedCategory("");
    setVoteStep("confirm");
    setConfirmAgainst(id);
  };

  const handleConfirmAgainst = () => {
    if (confirmAgainst && reason.trim().length >= 10 && selectedCategory) {
      handleVote(confirmAgainst, false);
      setConfirmAgainst(null);
      setReason("");
      setSelectedCategory("");
      setVoteStep("confirm");
    }
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "active": return "bg-primary/10 text-primary";
      case "pending": return "bg-accent/20 text-accent-foreground";
      case "closed": return "bg-muted text-muted-foreground";
      default: return "";
    }
  };

  const currentProposal = confirmAgainst ? proposals.find(p => p.id === confirmAgainst) : null;

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="bg-gradient-to-br from-primary/5 via-background to-accent/5">
        <div className="px-5 pt-12 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div>
              <h1 className="text-lg font-bold text-foreground">Proposals</h1>
              <p className="text-[10px] text-muted-foreground tracking-wide uppercase">Vote on community initiatives</p>
            </div>
          </div>
          <Button size="sm" variant="outline" className="rounded-full text-xs gap-1 glass-card">
            <Plus size={14} /> New
          </Button>
        </div>
      </div>

      <div className="px-5 pt-3">
        <div className="glass-card-strong rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <Shield size={20} className="text-primary" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-foreground">Verification Status</p>
            <p className="text-xs text-muted-foreground">Verified citizen • Eligible to vote</p>
          </div>
          <ChevronRight size={16} className="text-muted-foreground" />
        </div>
      </div>

      <div className="px-5 mt-5 space-y-3">
        <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Active Proposals</h3>
        {proposals.map((proposal, i) => {
          const forPercent = proposal.totalVotes > 0 ? (proposal.votesFor / proposal.totalVotes) * 100 : 0;
          const hasVoted = votedIds.has(proposal.id);

          return (
            <motion.div
              key={proposal.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className="glass-card-strong rounded-2xl p-4"
            >
              <div className="flex items-start justify-between mb-2">
                <span className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-full ${getStatusStyle(proposal.status)}`}>
                  {proposal.status}
                </span>
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Clock size={10} /> {proposal.deadline}
                </span>
              </div>
              <h4 className="font-bold text-foreground text-sm mb-1">{proposal.title}</h4>
              <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{proposal.description}</p>
              <span className="text-[10px] bg-primary/5 text-primary px-2.5 py-1 rounded-full font-semibold">{proposal.category}</span>

              {proposal.status === "active" && (
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-primary font-semibold">{forPercent.toFixed(0)}% For</span>
                    <span className="text-muted-foreground">{proposal.totalVotes.toLocaleString()} votes</span>
                  </div>
                  <Progress value={forPercent} className="h-2 bg-muted rounded-full" />

                  {!hasVoted ? (
                    <div className="flex gap-2 mt-3">
                      <Button
                        size="sm"
                        className="flex-1 text-xs gap-1.5 h-11"
                        onClick={() => handleVote(proposal.id, true)}
                      >
                        <Check size={14} /> Vote For
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 text-xs gap-1.5 h-11 border-destructive/30 text-destructive hover:bg-destructive/5"
                        onClick={() => handleVoteAgainstClick(proposal.id)}
                      >
                        <X size={14} /> Vote Against
                      </Button>
                    </div>
                  ) : (
                    <div className="mt-3 glass-card rounded-xl p-3 text-center">
                      <p className="text-xs text-primary font-semibold">✓ Your vote has been recorded</p>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Multi-step Vote Against Dialog */}
      <AlertDialog open={!!confirmAgainst} onOpenChange={(open) => { if (!open) { setConfirmAgainst(null); setVoteStep("confirm"); } }}>
        <AlertDialogContent className="max-w-[90vw] rounded-3xl p-0 overflow-hidden">
          <AnimatePresence mode="wait">
            {/* Step 1: Confirmation */}
            {voteStep === "confirm" && (
              <motion.div
                key="confirm"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="p-6"
              >
                <AlertDialogHeader>
                  <div className="mx-auto w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mb-3">
                    <AlertTriangle size={28} className="text-destructive" />
                  </div>
                  <AlertDialogTitle className="text-center text-lg">Are you sure?</AlertDialogTitle>
                  <AlertDialogDescription className="text-center text-sm leading-relaxed">
                    You're about to vote against <strong>"{currentProposal?.title}"</strong>. This action affects community development decisions and cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <div className="mt-4 glass-card rounded-2xl p-4">
                  <div className="flex items-center gap-3">
                    <ThumbsDown size={20} className="text-destructive" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">Your voice matters</p>
                      <p className="text-xs text-muted-foreground">We need to understand your concerns to improve proposals.</p>
                    </div>
                  </div>
                </div>
                <AlertDialogFooter className="flex-row gap-2 mt-5">
                  <AlertDialogCancel className="flex-1 rounded-full mt-0">Go Back</AlertDialogCancel>
                  <Button
                    onClick={() => setVoteStep("reason")}
                    className="flex-1 bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    size="lg"
                  >
                    Yes, Continue
                  </Button>
                </AlertDialogFooter>
              </motion.div>
            )}

            {/* Step 2: Select reason category + write reason */}
            {voteStep === "reason" && (
              <motion.div
                key="reason"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="p-6"
              >
                <AlertDialogHeader>
                  <div className="mx-auto w-16 h-16 rounded-full bg-accent/20 flex items-center justify-center mb-3">
                    <MessageSquare size={28} className="text-accent-foreground" />
                  </div>
                  <AlertDialogTitle className="text-center text-lg">Tell us why</AlertDialogTitle>
                  <AlertDialogDescription className="text-center text-sm">
                    Select a category and provide details so your feedback is constructive.
                  </AlertDialogDescription>
                </AlertDialogHeader>

                <div className="mt-4 space-y-4">
                  {/* Category pills */}
                  <div className="flex flex-wrap gap-2">
                    {reasonCategories.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                          selectedCategory === cat
                            ? "bg-primary text-primary-foreground border-primary"
                            : "glass-card text-muted-foreground border-border"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Describe your concerns in detail..."
                    className="w-full min-h-[100px] rounded-2xl border border-border bg-card p-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                  />
                  <p className={`text-[10px] ${reason.trim().length >= 10 ? 'text-primary' : 'text-muted-foreground'}`}>
                    {reason.trim().length}/10 characters minimum
                  </p>
                </div>

                <AlertDialogFooter className="flex-row gap-2 mt-4">
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => setVoteStep("confirm")}
                    className="flex-1"
                  >
                    Back
                  </Button>
                  <Button
                    onClick={() => setVoteStep("review")}
                    disabled={reason.trim().length < 10 || !selectedCategory}
                    size="lg"
                    className="flex-1"
                  >
                    Review
                  </Button>
                </AlertDialogFooter>
              </motion.div>
            )}

            {/* Step 3: Review & Submit */}
            {voteStep === "review" && (
              <motion.div
                key="review"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="p-6"
              >
                <AlertDialogHeader>
                  <AlertDialogTitle className="text-center text-lg">Review Your Vote</AlertDialogTitle>
                  <AlertDialogDescription className="text-center text-sm">
                    Please confirm the details below before submitting.
                  </AlertDialogDescription>
                </AlertDialogHeader>

                <div className="mt-4 space-y-3">
                  <div className="glass-card rounded-2xl p-4">
                    <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mb-1">Proposal</p>
                    <p className="text-sm font-semibold text-foreground">{currentProposal?.title}</p>
                  </div>
                  <div className="glass-card rounded-2xl p-4">
                    <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mb-1">Category</p>
                    <span className="text-xs bg-destructive/10 text-destructive px-2.5 py-1 rounded-full font-semibold">{selectedCategory}</span>
                  </div>
                  <div className="glass-card rounded-2xl p-4">
                    <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mb-1">Your Reason</p>
                    <p className="text-sm text-foreground leading-relaxed">{reason}</p>
                  </div>
                </div>

                <AlertDialogFooter className="flex-row gap-2 mt-5">
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => setVoteStep("reason")}
                    className="flex-1"
                  >
                    Edit
                  </Button>
                  <AlertDialogAction
                    onClick={handleConfirmAgainst}
                    className="flex-1 rounded-full h-14 bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    Submit Vote
                  </AlertDialogAction>
                </AlertDialogFooter>
              </motion.div>
            )}
          </AnimatePresence>
        </AlertDialogContent>
      </AlertDialog>

      <BottomNav />
    </div>
  );
};

export default OngoingPage;
