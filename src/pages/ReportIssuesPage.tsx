import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileVideo,
  Headphones,
  PhoneCall,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import BottomNav from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useApp } from "@/context/AppContext";
import { attachmentFromFile, CITIZEN_REPORT_CATEGORIES } from "@/lib/reporting";
import { CitizenReport, CitizenReportCategory, LgaZoneStatus, ReportAttachment, ReportSeverity } from "@/types";

const categoryIcon: Record<CitizenReportCategory, typeof ShieldAlert> = {
  Infrastructure: AlertTriangle,
  Security: ShieldAlert,
  Health: CheckCircle2,
  Education: Clock,
  Other: PhoneCall,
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

const ReportIssuesPage = () => {
  const navigate = useNavigate();
  const { submitReport, currentUserReports } = useApp();
  const [category, setCategory] = useState<CitizenReportCategory>("Infrastructure");
  const [description, setDescription] = useState("");
  const [attachments, setAttachments] = useState<ReportAttachment[]>([]);
  const [confirmedReport, setConfirmedReport] = useState<CitizenReport | null>(null);
  const [error, setError] = useState("");

  const sortedReports = useMemo(
    () => [...currentUserReports].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [currentUserReports],
  );

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    setAttachments((prev) => [...prev, ...Array.from(files).map(attachmentFromFile)]);
  };

  const handleSubmit = () => {
    setError("");
    if (description.trim().length < 20) {
      setError("Add a little more detail so officials can understand the issue.");
      return;
    }

    try {
      const report = submitReport({ category, description, attachments });
      setConfirmedReport(report);
      setDescription("");
      setAttachments([]);
      setCategory("Infrastructure");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Report submission failed.");
    }
  };

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="bg-gradient-to-br from-primary/5 via-background to-accent/5 px-5 pt-12 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-foreground">Report Anything</h1>
            <p className="text-[10px] text-muted-foreground tracking-wide uppercase">Civic issue intake</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
            <ShieldAlert size={20} />
          </div>
        </div>
      </div>

      <div className="px-5 pt-4 space-y-4">
        <button
          type="button"
          onClick={() => navigate("/voice-demo?voicePreview=true")}
          className="w-full text-left glass-card-strong rounded-2xl p-4 flex items-center gap-3 transition-all hover:border-primary/40"
        >
          <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shrink-0">
            <Headphones size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-foreground">AI Voice Chat</p>
            <p className="text-xs text-muted-foreground mt-0.5">File your report through a guided voice call instead of typing.</p>
          </div>
          <ChevronRight size={18} className="text-muted-foreground shrink-0" />
        </button>

        {confirmedReport && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-primary/25 bg-primary/5 p-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                <CheckCircle2 size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-foreground">Report received</p>
                <p className="text-xs text-muted-foreground mt-1">Reference ID</p>
                <p className="font-mono text-lg font-bold text-foreground mt-0.5">{confirmedReport.referenceId}</p>
                <div className="flex flex-wrap gap-2 mt-3">
                  <Badge variant="outline" className="bg-card">{confirmedReport.category}</Badge>
                  <Badge variant="outline" className={severityClass[confirmedReport.severity]}>
                    {confirmedReport.severity}
                  </Badge>
                  <Badge variant="outline" className={zoneClass[confirmedReport.estimatedLgaZoneStatus]}>
                    {confirmedReport.estimatedLgaZoneStatus}
                  </Badge>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4 rounded-full"
                  onClick={() => setConfirmedReport(null)}
                >
                  File another report
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        <section className="glass-card-strong rounded-2xl p-4 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Category</p>
              <p className="text-[10px] text-muted-foreground">Slide to see more</p>
            </div>
            <div className="flex gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1 -mx-1 px-1">
              {CITIZEN_REPORT_CATEGORIES.map((item) => {
                const Icon = categoryIcon[item.value];
                const selected = category === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setCategory(item.value)}
                    className={`text-left rounded-xl border p-3 transition-all min-h-[92px] w-[150px] shrink-0 snap-start ${
                      selected ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <Icon size={17} />
                      <span className="text-sm font-bold">{item.label}</span>
                    </div>
                    <p className={`text-[11px] leading-snug ${selected ? "text-primary-foreground/75" : "text-muted-foreground"}`}>
                      {item.helper}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 block">
              Description
            </label>
            <Textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe what happened, where it is, and who is affected."
              className="min-h-[140px] bg-card rounded-2xl resize-none"
            />
          </div>

          <div>
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Media</p>
            <div className="grid grid-cols-2 gap-2">
              <label className="rounded-xl border border-border bg-card p-3 flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <Camera size={17} className="text-primary" />
                Add photos
                <input className="hidden" type="file" accept="image/*" multiple onChange={(event) => handleFiles(event.target.files)} />
              </label>
              <label className="rounded-xl border border-border bg-card p-3 flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <FileVideo size={17} className="text-primary" />
                Add video
                <input className="hidden" type="file" accept="video/*" multiple onChange={(event) => handleFiles(event.target.files)} />
              </label>
            </div>
            {attachments.length > 0 && (
              <div className="mt-2 space-y-2">
                {attachments.map((attachment) => (
                  <div key={attachment.id} className="rounded-xl border border-border bg-background/50 px-3 py-2 flex items-center gap-2">
                    {attachment.type === "video" ? <FileVideo size={14} /> : <Camera size={14} />}
                    <span className="text-xs truncate flex-1">{attachment.name}</span>
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => setAttachments((prev) => prev.filter((item) => item.id !== attachment.id))}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && <p className="text-xs text-destructive font-medium">{error}</p>}

          <Button onClick={handleSubmit} className="w-full h-12 rounded-xl">
            Submit Report
            <ChevronRight size={16} />
          </Button>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-foreground">Report History</h2>
            <span className="text-xs text-muted-foreground">{sortedReports.length} reports</span>
          </div>

          {sortedReports.length === 0 ? (
            <div className="glass-card-strong rounded-2xl p-5 text-center">
              <p className="text-sm font-semibold text-foreground">No reports yet</p>
              <p className="text-xs text-muted-foreground mt-1">Reports filed in the app or by phone will appear here.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {sortedReports.map((report) => (
                <ReportHistoryItem key={report.id} report={report} />
              ))}
            </div>
          )}
        </section>
      </div>

      <BottomNav />
    </div>
  );
};

function ReportHistoryItem({ report }: { report: CitizenReport }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card-strong rounded-2xl p-4"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
          {report.channel === "voice" ? <PhoneCall size={17} /> : <ShieldAlert size={17} />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-mono text-xs font-bold text-foreground">{report.referenceId}</p>
            <Badge variant="outline" className="text-[10px]">
              {report.channel === "voice" ? "Filed by phone" : "Filed in app"}
            </Badge>
          </div>
          <p className="text-sm text-foreground mt-2 line-clamp-2">{report.description}</p>
          <div className="flex flex-wrap gap-2 mt-3">
            <Badge variant="outline" className="bg-card">{report.category}</Badge>
            <Badge variant="outline" className={severityClass[report.severity]}>{report.severity}</Badge>
            <Badge variant="outline" className={zoneClass[report.estimatedLgaZoneStatus]}>
              {report.estimatedLgaZoneStatus}
            </Badge>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default ReportIssuesPage;
