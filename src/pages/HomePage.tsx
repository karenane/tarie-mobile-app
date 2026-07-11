import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, MessageCircle, Share2, Plus, Image, FileText, Video, Send, Shield, ShieldAlert, ShieldCheck, Globe, Building, MapPin, Filter, Bell, X } from "lucide-react";
import { MOCK_POSTS } from "@/data/mockData";
import { useApp } from "@/context/AppContext";
import { Post } from "@/types";
import BottomNav from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useNavigate } from "react-router-dom";

type FilterType = "all" | "national" | "state" | "local";
type PostTarget = "ward" | "state" | "federal";

const HomePage = () => {
  const { user } = useApp();
  const navigate = useNavigate();
  const [posts, setPosts] = useState<Post[]>(MOCK_POSTS);
  const [showCompose, setShowCompose] = useState(false);
  const [newPost, setNewPost] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [postTarget, setPostTarget] = useState<PostTarget | null>(null);
  const [showTargetPicker, setShowTargetPicker] = useState(false);

  const filteredPosts = posts.filter(
    (p) => filter === "all" || p.level === filter
  );

  const toggleLike = (id: string) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === id
          ? { ...p, isLiked: !p.isLiked, likes: p.isLiked ? p.likes - 1 : p.likes + 1 }
          : p
      )
    );
  };

  const handlePost = () => {
    if (!newPost.trim()) return;
    if (!postTarget) {
      setShowTargetPicker(true);
      return;
    }
    const levelMap: Record<PostTarget, Post["level"]> = {
      ward: "local",
      state: "state",
      federal: "national",
    };
    const post: Post = {
      id: Date.now().toString(),
      author: user?.name || "You",
      authorAvatar: user?.name?.split(" ").map((n) => n[0]).join("").slice(0, 2) || "U",
      content: newPost,
      likes: 0,
      comments: 0,
      shares: 0,
      timestamp: "Just now",
      isLiked: false,
      type: "regular",
      level: levelMap[postTarget],
    };
    setPosts((prev) => [post, ...prev]);
    setNewPost("");
    setPostTarget(null);
    setShowCompose(false);
    setShowTargetPicker(false);
  };

  const confirmTarget = (target: PostTarget) => {
    setPostTarget(target);
    setShowTargetPicker(false);
  };

  const getVerificationBadge = (post: Post) => {
    if (post.type !== "verification") return null;
    const config = {
      verified: { icon: ShieldCheck, label: "Verified", className: "bg-primary/10 text-primary" },
      disputed: { icon: ShieldAlert, label: "Disputed", className: "bg-destructive/10 text-destructive" },
      pending: { icon: Shield, label: "Pending", className: "bg-accent/20 text-accent-foreground" },
    };
    const c = config[post.verificationStatus || "pending"];
    return (
      <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2.5 py-1 rounded-full ${c.className}`}>
        <c.icon size={10} />
        {c.label}
      </span>
    );
  };

  const filters: { key: FilterType; label: string; icon: typeof Globe }[] = [
    { key: "all", label: "All", icon: Filter },
    { key: "national", label: "National", icon: Globe },
    { key: "state", label: "State", icon: Building },
    { key: "local", label: "Local", icon: MapPin },
  ];

  const initials = user?.name?.split(" ").map((n) => n[0]).join("").slice(0, 2);

  const postTargets: { key: PostTarget; label: string; desc: string; icon: typeof Globe }[] = [
    { key: "ward", label: "My Ward", desc: "Visible to people in your ward", icon: MapPin },
    { key: "state", label: "My State", desc: "Visible to people in your state", icon: Building },
    { key: "federal", label: "National", desc: "Visible to everyone across Nigeria", icon: Globe },
  ];

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <div className="bg-gradient-to-br from-primary/5 via-background to-accent/5">
        <div className="px-5 pt-12 pb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Good Morning!</p>
              <h1 className="text-xl font-bold text-foreground">{user?.name || "Citizen"}</h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button className="w-10 h-10 rounded-full bg-card border border-border flex items-center justify-center relative">
              <Bell size={18} className="text-muted-foreground" />
              <div className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-destructive rounded-full border-2 border-background" />
            </button>
            <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-sm font-bold ring-2 ring-primary/20">
              {initials}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="px-5 pb-3 flex gap-2 overflow-x-auto no-scrollbar">
          {filters.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap border ${
                filter === f.key
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-muted-foreground border-border"
              }`}
            >
              <f.icon size={12} />
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Quick compose */}
      {!showCompose && (
        <div className="px-5 py-3 space-y-3">
          <button
            onClick={() => navigate("/reports")}
            className="w-full bg-primary text-primary-foreground rounded-2xl p-4 flex items-center gap-3 text-left"
          >
            <div className="w-10 h-10 rounded-full bg-primary-foreground/15 flex items-center justify-center">
              <ShieldAlert size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">Report Anything</p>
              <p className="text-xs text-primary-foreground/75 mt-0.5">Infrastructure, security, health, education, or other civic issues</p>
            </div>
          </button>
          <button
            onClick={() => setShowCompose(true)}
            className="w-full bg-card border border-border rounded-2xl p-4 flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Plus size={20} className="text-primary" />
            </div>
            <span className="text-muted-foreground text-sm">Share something with your community...</span>
          </button>
        </div>
      )}

      {/* Compose */}
      <AnimatePresence>
        {showCompose && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-b border-border overflow-hidden"
          >
            <div className="p-5 space-y-3">
              <Textarea
                placeholder="Share your thoughts with the community..."
                value={newPost}
                onChange={(e) => setNewPost(e.target.value)}
                className="min-h-[100px] bg-card resize-none rounded-2xl"
                autoFocus
              />

              {/* Post target selector */}
              {postTarget && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Posting to:</span>
                  <span className="text-xs font-semibold bg-primary/10 text-primary px-3 py-1 rounded-full flex items-center gap-1">
                    {postTargets.find(t => t.key === postTarget)?.label}
                    <button onClick={() => setPostTarget(null)}><X size={12} /></button>
                  </span>
                </div>
              )}

              {/* Target picker overlay */}
              <AnimatePresence>
                {showTargetPicker && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="bg-card border border-border rounded-2xl p-4 space-y-2"
                  >
                    <p className="text-sm font-semibold text-foreground mb-2">Where should this post appear?</p>
                    {postTargets.map((t) => (
                      <button
                        key={t.key}
                        onClick={() => confirmTarget(t.key)}
                        className={`w-full text-left px-4 py-3 rounded-xl transition-all flex items-center gap-3 ${
                          postTarget === t.key ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                        }`}
                      >
                        <t.icon size={18} />
                        <div>
                          <p className="font-semibold text-sm">{t.label}</p>
                          <p className={`text-xs ${postTarget === t.key ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{t.desc}</p>
                        </div>
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex items-center justify-between">
                <div className="flex gap-2">
                  {[Image, Video, FileText].map((Icon, i) => (
                    <button key={i} className="w-9 h-9 rounded-full bg-muted flex items-center justify-center text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors">
                      <Icon size={16} />
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="rounded-full px-4" onClick={() => { setShowCompose(false); setShowTargetPicker(false); setPostTarget(null); }}>
                    Cancel
                  </Button>
                  <Button onClick={handlePost} size="sm" className="rounded-full px-5">
                    <Send size={14} className="mr-1" /> Post
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Section header */}
      <div className="px-5 pb-2 pt-3 flex items-center justify-between">
        <h2 className="text-base font-bold text-foreground">Recent Activity</h2>
        <span className="text-xs text-muted-foreground">{filteredPosts.length} posts</span>
      </div>

      {/* Posts Feed */}
      <div className="px-5 space-y-3 pb-4">
        {filteredPosts.map((post, i) => (
          <motion.div
            key={post.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`bg-card border border-border rounded-2xl overflow-hidden ${
              post.type === "verification" ? "ring-1 ring-primary/20" : ""
            }`}
          >
            {post.type === "verification" && (
              <div className="bg-primary/5 px-4 py-2 flex items-center gap-2 border-b border-primary/10">
                {getVerificationBadge(post)}
                <span className="text-[10px] text-muted-foreground uppercase font-medium tracking-wide">
                  Citizen Verification
                </span>
              </div>
            )}

            <div className="p-4">
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${
                  post.type === "verification"
                    ? "bg-primary/10 text-primary ring-2 ring-primary/20"
                    : "bg-secondary text-secondary-foreground"
                }`}>
                  {post.authorAvatar}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-sm text-foreground">{post.author}</p>
                    {post.level && (
                      <span className="text-[9px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full uppercase font-medium">
                        {post.level}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">{post.timestamp}</p>
                </div>
              </div>

              <p className="text-sm text-foreground leading-relaxed mb-3">{post.content}</p>

              {post.type === "verification" && post.mediaUrl && (
                <div className="mb-3 rounded-2xl overflow-hidden border border-border relative">
                  <img src={post.mediaUrl} alt="Verification media" className="w-full h-48 object-cover" />
                  {post.mediaType === "video" && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                      <div className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center">
                        <Video size={20} className="text-foreground ml-0.5" />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {post.type === "verification" && !post.mediaUrl && post.mediaType === "video" && (
                <div className="mb-3 rounded-2xl bg-muted h-48 flex items-center justify-center border border-border">
                  <div className="text-center">
                    <Video size={32} className="text-muted-foreground mx-auto mb-1" />
                    <p className="text-xs text-muted-foreground">Video evidence attached</p>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-1 pt-3 border-t border-border">
                <button
                  onClick={() => toggleLike(post.id)}
                  className={`flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-full transition-colors ${
                    post.isLiked ? "bg-destructive/10" : "hover:bg-muted"
                  }`}
                >
                  <Heart
                    size={16}
                    className={post.isLiked ? "fill-destructive text-destructive" : "text-muted-foreground"}
                  />
                  <span className={`text-xs ${post.isLiked ? "text-destructive" : "text-muted-foreground"}`}>
                    {post.likes}
                  </span>
                </button>
                <button className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-full hover:bg-muted transition-colors">
                  <MessageCircle size={16} className="text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">{post.comments}</span>
                </button>
                <button className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-full hover:bg-muted transition-colors">
                  <Share2 size={16} className="text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">{post.shares}</span>
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Community Conversations CTA - below feed */}
      <div className="px-5 py-4">
        <div className="bg-gradient-to-r from-primary to-primary/80 rounded-2xl p-5 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2" />
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-2">
              <div className="flex -space-x-2">
                {["ED", "RA", "OT"].map((a, i) => (
                  <div key={i} className="w-7 h-7 rounded-full bg-white/20 border-2 border-primary flex items-center justify-center text-[9px] font-bold text-white">
                    {a}
                  </div>
                ))}
              </div>
              <span className="text-xs text-white/70 font-medium">+247 active</span>
            </div>
            <p className="text-white font-bold text-base">Start a Community Conversation</p>
            <p className="text-white/60 text-xs mt-0.5">Create speaking groups to discuss issues that matter — infrastructure, education, security and more.</p>
            <button
              onClick={() => setShowCompose(true)}
              className="mt-3 bg-white text-primary font-semibold text-xs px-5 py-2.5 rounded-full"
            >
              Start a Conversation
            </button>
          </div>
        </div>
      </div>

      <BottomNav />
    </div>
  );
};

export default HomePage;
