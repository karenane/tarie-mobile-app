import { useState } from "react";
import { motion } from "framer-motion";
import { useApp } from "@/context/AppContext";
import { Bell, Building, Globe, MessageSquare, Video, Megaphone, FileText, Users, Play } from "lucide-react";
import BottomNav from "@/components/BottomNav";

const typeConfig = {
  memo: { icon: FileText, label: "Official Memo", color: "bg-muted text-muted-foreground" },
  message: { icon: MessageSquare, label: "Direct Message", color: "bg-primary/10 text-primary" },
  video: { icon: Video, label: "Video Address", color: "bg-accent/20 text-accent-foreground" },
  campaign: { icon: Megaphone, label: "Campaign", color: "bg-destructive/10 text-destructive" },
};

const AnnouncementsPage = () => {
  const [filter, setFilter] = useState<"all" | "national" | "state" | "direct">("all");
  const { announcements: allAnnouncements } = useApp();

  const announcements = allAnnouncements.filter((a) => {
    if (filter === "all") return true;
    if (filter === "direct") return a.type === "message" || a.type === "video" || a.type === "campaign";
    return a.level === filter;
  });

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <div className="bg-gradient-to-br from-primary/5 via-background to-accent/5">
        <div className="px-5 pt-12 pb-2">
          <div className="flex items-center gap-3">
            <div>
              <h1 className="text-lg font-bold text-foreground">Communications</h1>
              <p className="text-[10px] text-muted-foreground tracking-wide uppercase">Official messages & announcements</p>
            </div>
          </div>
        </div>
        <div className="px-5 py-3 flex gap-2 overflow-x-auto no-scrollbar">
          {[
            { key: "all", label: "All", icon: Bell },
            { key: "direct", label: "Direct", icon: MessageSquare },
            { key: "national", label: "National", icon: Globe },
            { key: "state", label: "State", icon: Building },
          ].map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key as typeof filter)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all border shrink-0 ${
                filter === f.key
                  ? "bg-primary text-primary-foreground border-primary"
                  : "glass-card text-muted-foreground border-border"
              }`}
            >
              <f.icon size={12} />
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-5 mt-3 space-y-3">
        {announcements.map((ann, i) => {
          const config = typeConfig[ann.type || "memo"];
          const TypeIcon = config.icon;
          const isDirect = ann.type === "message" || ann.type === "video" || ann.type === "campaign";

          return (
            <motion.div
              key={ann.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className={`rounded-2xl p-4 ${
                isDirect
                  ? "bg-gradient-to-br from-primary/5 to-accent/5 border border-primary/15"
                  : "glass-card-strong"
              } ${!ann.isRead ? "ring-1 ring-primary/20" : ""}`}
            >
              <div className="flex items-start gap-3">
                {isDirect && ann.sourceAvatar && (
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shrink-0">
                    {ann.sourceAvatar}
                  </div>
                )}
                {!isDirect && !ann.isRead && (
                  <div className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  {/* Type badge & date */}
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1 ${config.color}`}>
                      <TypeIcon size={10} />
                      {config.label}
                    </span>
                    <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                      ann.level === "national"
                        ? "bg-primary/10 text-primary"
                        : "bg-accent/20 text-accent-foreground"
                    }`}>
                      {ann.level}
                    </span>
                    <span className="text-[10px] text-muted-foreground ml-auto">{ann.date}</span>
                  </div>

                  {/* Source info for direct messages */}
                  {isDirect && (
                    <div className="mb-1.5">
                      <span className="text-xs font-bold text-foreground">{ann.source}</span>
                      {ann.sourceRole && (
                        <span className="text-[10px] text-muted-foreground ml-1.5">• {ann.sourceRole}</span>
                      )}
                    </div>
                  )}

                  <h4 className="font-bold text-sm text-foreground mb-1">{ann.title}</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">{ann.content}</p>

                  {/* Video play button */}
                  {ann.type === "video" && (
                    <button className="mt-3 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold">
                      <Play size={14} />
                      Watch Video Address
                    </button>
                  )}

                  {/* Campaign CTA */}
                  {ann.type === "campaign" && (
                    <button className="mt-3 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold">
                      <Megaphone size={14} />
                      Join Campaign
                    </button>
                  )}

                  {/* Footer: source for memos + recipient count */}
                  <div className="flex items-center gap-3 mt-2">
                    {!isDirect && (
                      <p className="text-[10px] text-muted-foreground font-medium">From {ann.source}</p>
                    )}
                    {ann.recipientCount && (
                      <span className="text-[10px] text-muted-foreground flex items-center gap-1 ml-auto">
                        <Users size={10} />
                        Sent to {(ann.recipientCount / 1000).toFixed(0)}k constituents
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      <BottomNav />
    </div>
  );
};

export default AnnouncementsPage;
