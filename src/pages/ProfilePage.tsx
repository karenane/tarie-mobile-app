import { motion } from "framer-motion";
import { useApp } from "@/context/AppContext";
import { Settings, ChevronRight, Vote, MessageSquare, FileText, MapPin, Calendar, LogOut, Shield, ShieldCheck, Users, Bell, Mic } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import { useNavigate } from "react-router-dom";

const recentActions = [
  { icon: Vote, label: "Voted on Solar Power Initiative", time: "2 days ago", color: "text-primary" },
  { icon: MessageSquare, label: "Engaged in Waste Management discussion", time: "4 days ago", color: "text-primary" },
  { icon: FileText, label: "Submitted Youth Digital Literacy proposal", time: "1 week ago", color: "text-accent-foreground" },
];

const settingsItems = [
    { label: "Notification Preferences", icon: Settings },
    { label: "Privacy & Security", icon: Settings },
    { label: "Language", icon: Settings },
    { label: "Voice Settings", icon: Mic },
    { label: "Help & Support", icon: Settings },
  ];

const ProfilePage = () => {
  const { user, setUser, setIsOnboarded, currentUserReports } = useApp();
  const navigate = useNavigate();

  const handleLogout = () => {
    setUser(null);
    setIsOnboarded(false);
    navigate("/");
  };

  const initials = user?.name?.split(" ").map((n) => n[0]).join("").slice(0, 2);

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Hero Header - merged from HomePage */}
      <div className="relative overflow-hidden bg-gradient-to-br from-primary via-primary/95 to-primary/80">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white rounded-full -translate-y-1/2 translate-x-1/3" />
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-white rounded-full translate-y-1/2 -translate-x-1/4" />
        </div>

        <div className="relative z-10 px-5 pt-12 pb-6">
          {/* Brand */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center border border-white/20">
                <svg viewBox="0 0 64 64" className="w-6 h-6" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M32 6L56 16V40C56 50 32 58 32 58C32 58 8 50 8 40V16L32 6Z" fill="#E5B547"/>
                  <path d="M32 12L48 19V38C48 45 32 51 32 51C32 51 16 45 16 38V19L32 12Z" fill="#ECE4D2"/>
                  <path d="M26 34L30 38L38 28" stroke="#2d8a5e" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <div>
                <p className="text-[10px] text-white/60 font-semibold uppercase tracking-widest">Development Reimagined</p>
                <h1 className="text-white font-bold text-lg leading-tight">Tarié</h1>
              </div>
            </div>
            <button className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center border border-white/20 relative">
              <Bell size={18} className="text-white" />
              <div className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-red-400 rounded-full border-2 border-primary" />
            </button>
          </div>

          {/* Greeting */}
          <div className="mb-5">
            <p className="text-white/70 text-sm font-medium mb-1">Good {new Date().getHours() < 12 ? "Morning" : new Date().getHours() < 17 ? "Afternoon" : "Evening"}</p>
            <h2 className="text-white text-2xl font-bold leading-tight">{user?.name || "Citizen"}</h2>
          </div>

          {/* Profile details */}
          <div className="flex items-center gap-4 mb-5">
            <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center text-primary-foreground text-xl font-bold backdrop-blur-sm border border-white/20">
              {initials}
            </div>
            <div>
              <div className="flex items-center gap-1 text-primary-foreground/70 text-sm mt-0.5">
                <MapPin size={12} />
                <span>{user?.lga}, {user?.state}</span>
              </div>
              <div className="flex items-center gap-1 text-primary-foreground/70 text-sm mt-0.5">
                <Calendar size={12} />
                <span>Joined {user?.joinedDate}</span>
              </div>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { label: "Reports", value: currentUserReports.length.toString(), icon: Shield, trend: "Your filings" },
              { label: "Engaged", value: "7", icon: Users, trend: "Active" },
              { label: "Verified", value: "3", icon: ShieldCheck, trend: "Confirmed" },
            ].map((stat) => (
              <div key={stat.label} className="bg-white/10 backdrop-blur-sm rounded-2xl p-3 border border-white/10">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <stat.icon size={14} className="text-white/80" />
                  <span className="text-white/70 text-[10px] font-medium uppercase tracking-wider">{stat.label}</span>
                </div>
                <p className="text-white text-xl font-bold leading-none">{stat.value}</p>
                <p className="text-white/50 text-[9px] mt-1">{stat.trend}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Actions */}
      <div className="px-5 mt-6">
        <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Recent Actions</h3>
        <div className="glass-card-strong rounded-2xl overflow-hidden">
          {recentActions.map((action, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.1 }}
              className={`flex items-center gap-3 p-4 ${i < recentActions.length - 1 ? "border-b border-border" : ""}`}
            >
              <div className={`w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center ${action.color}`}>
                <action.icon size={16} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{action.label}</p>
                <p className="text-xs text-muted-foreground">{action.time}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Settings */}
      <div className="px-5 mt-6">
        <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Settings</h3>
        <div className="glass-card-strong rounded-2xl overflow-hidden">
{settingsItems.map((item, i) => (
              <button
                key={i}
                onClick={() => {
                  if (item.label === "Voice Settings") {
                    navigate("/voice-setup");
                  }
                  // Other settings could navigate to their respective pages
                }}
                className={`w-full flex items-center justify-between p-4 ${i < settingsItems.length - 1 ? "border-b border-border" : ""}`}
              >
                <span className="text-sm text-foreground">{item.label}</span>
                <ChevronRight size={16} className="text-muted-foreground" />
              </button>
            ))}
        </div>
      </div>

      {/* Logout */}
      <div className="px-5 mt-6 mb-4">
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 p-4 rounded-2xl bg-destructive/10 text-destructive font-medium text-sm"
        >
          <LogOut size={16} />
          Sign Out
        </button>
      </div>

      <BottomNav />
    </div>
  );
};

export default ProfilePage;
