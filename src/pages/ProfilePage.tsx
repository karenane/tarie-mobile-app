import { motion } from "framer-motion";
import { useApp } from "@/context/AppContext";
import { Settings, ChevronRight, Vote, MessageSquare, FileText, MapPin, Calendar, LogOut } from "lucide-react";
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

  const initials = user?.name?.split(" ").map((n) => n[0]).join("").slice(0, 2) || "U";

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <div className="bg-gradient-to-br from-primary to-primary/80 px-5 pt-12 pb-16 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2" />
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-6">
            <h1 className="text-lg font-bold text-primary-foreground">Profile</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center text-primary-foreground text-xl font-bold backdrop-blur-sm">
              {initials}
            </div>
            <div>
              <h2 className="text-xl font-bold text-primary-foreground">{user?.name}</h2>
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
        </div>
      </div>

      {/* Stats */}
      <div className="px-5 -mt-8 relative z-10">
        <div className="glass-card-strong rounded-2xl p-4 grid grid-cols-3 gap-4">
          {[
            { value: "3", label: "Votes" },
            { value: "7", label: "Engaged" },
            { value: currentUserReports.length.toString(), label: "Reports" },
          ].map((stat) => (
            <div key={stat.label} className="text-center">
              <p className="text-2xl font-bold text-foreground">{stat.value}</p>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
            </div>
          ))}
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
