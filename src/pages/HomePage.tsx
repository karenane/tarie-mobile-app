import { useRef, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, MessageCircle, Share2, Plus, Image, FileText, Video, Send, Shield, ShieldAlert, ShieldCheck, Globe, Building, MapPin, Filter, X, TrendingUp, Menu } from "lucide-react";
import { MOCK_POSTS } from "@/data/mockData";
import { useApp } from "@/context/AppContext";
import { Post } from "@/types";
import BottomNav from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type FilterType = "all" | "national" | "state" | "local";
type PostTarget = "ward" | "state" | "federal";

const HomePage = () => {
  const { user } = useApp();
  const [posts, setPosts] = useState<Post[]>(MOCK_POSTS);
  const [showCompose, setShowCompose] = useState(false);
  const [newPost, setNewPost] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [postTarget, setPostTarget] = useState<PostTarget | null>(null);
  const [showTargetPicker, setShowTargetPicker] = useState(false);
  const [showFab, setShowFab] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => setShowFab(el.scrollTop > 150);
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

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
      pending: { icon: Shield, label: "Pending", className: "bg-muted/30 text-muted-foreground" },
    };
    const c = config[post.verificationStatus || "pending"];
    return (
      <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${c.className}`}>
        <c.icon size={10} />
        {c.label}
      </span>
    );
  };

  const filters: { key: FilterType; label: string; icon: typeof Globe }[] = [
    { key: "all", label: "All", icon: Globe },
    { key: "national", label: "National", icon: Globe },
    { key: "state", label: "State", icon: Building },
    { key: "local", label: "Local", icon: MapPin },
  ];

  const postTargets: { key: PostTarget; label: string; desc: string; icon: typeof Globe }[] = [
    { key: "ward", label: "My Ward", desc: "Visible to people in your ward", icon: MapPin },
    { key: "state", label: "My State", desc: "Visible to people in your state", icon: Building },
    { key: "federal", label: "National", desc: "Visible to everyone across Nigeria", icon: Globe },
  ];

  const initials = user?.name?.split(" ").map((n) => n[0]).join("").slice(0, 2);

  return (
    <div className="min-h-screen bg-background pb-20" ref={scrollRef}>
      <header className="sticky top-0 z-50 bg-background border-b border-border px-4 h-14">
        <div className="grid grid-cols-3 items-center h-full">
          <button
            onClick={() => {}}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-muted/50 transition-colors"
          >
            <Menu size={20} />
          </button>
          <div className="justify-self-center">
            <img src="/images/tare-logo.png" alt="Tarié" className="h-8 w-auto" />
          </div>
          <div className="justify-self-end">
            <div className="w-9 h-9 rounded-full bg-primary/10 border border-border flex items-center justify-center text-xs font-bold text-primary">
              {initials || "U"}
            </div>
          </div>
        </div>
      </header>

      <div className="border-b border-border">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 border border-border flex items-center justify-center text-xs font-bold text-primary">
              {initials || "U"}
            </div>
            <button
              onClick={() => setShowCompose(true)}
              className="flex-1 text-left px-4 py-2.5 bg-muted/30 text-muted-foreground text-sm rounded-full hover:bg-muted/50 transition-colors"
            >
              What's on your mind?
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-4">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 bg-background border-b border-border mb-4">
          {filters.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium transition-all whitespace-nowrap ${
                filter === f.key
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/50 text-muted-foreground border border-border/60 hover:bg-muted/80"
              }`}
            >
              <f.icon size={11} />
              {f.label}
            </button>
          ))}
        </div>

        <AnimatePresence>
          {showCompose && (
            <motion.div
              initial={{ opacity: 0, height: 0, y: -10 }}
              animate={{ opacity: 1, height: "auto", y: 0 }}
              exit={{ opacity: 0, height: 0, y: -10 }}
              className="bg-card border border-border rounded-2xl overflow-hidden mb-4"
            >
              <div className="p-4 space-y-3">
                <Textarea
                  placeholder="What's your community concern today?"
                  value={newPost}
                  onChange={(e) => setNewPost(e.target.value)}
                  className="min-h-[90px] bg-background resize-none rounded-xl text-sm border-border/60 focus:border-primary/30"
                  autoFocus
                />

                {postTarget && (
                  <div className="flex items-center justify-between bg-muted/30 rounded-full px-3 py-2">
                    <span className="text-xs text-muted-foreground">Post to:</span>
                    <span className="text-xs font-semibold bg-primary/10 text-primary px-3 py-1 rounded-full">
                      {postTargets.find((t) => t.key === postTarget)?.label}
                    </span>
                    <button onClick={() => setPostTarget(null)}>
                      <X size={14} className="text-muted-foreground hover:text-foreground" />
                    </button>
                  </div>
                )}

                <AnimatePresence>
                  {showTargetPicker && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      className="bg-muted/20 border border-border/60 rounded-xl p-3 space-y-2 mt-2"
                    >
                      <p className="text-sm font-medium text-foreground mb-2">Choose your audience:</p>
                      {postTargets.map((t) => (
                        <button
                          key={t.key}
                          onClick={() => confirmTarget(t.key)}
                          className={`w-full text-left px-4 py-2.5 rounded-lg transition-all flex items-center gap-3 ${
                            postTarget === t.key
                              ? "bg-primary/10 text-primary border border-primary/30"
                              : "hover:bg-muted/50 border border-transparent"
                          }`}
                        >
                          <t.icon size={16} />
                          <div>
                            <p className="font-medium text-sm">{t.label}</p>
                            <p className={`text-xs ${postTarget === t.key ? "text-primary/70" : "text-muted-foreground"}`}>
                              {t.desc}
                            </p>
                          </div>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex gap-1.5">
                    {[Plus].map((Icon, i) => (
                      <button
                        key={i}
                        className="w-8 h-8 rounded-full bg-muted/50 flex items-center justify-center text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors"
                      >
                        <Icon size={14} />
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setShowCompose(false);
                        setShowTargetPicker(false);
                        setPostTarget(null);
                      }}
                      className="rounded-full px-4 text-xs h-8"
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handlePost}
                      size="sm"
                      className="rounded-full px-5 text-xs h-8"
                    >
                      <Heart size={12} className="mr-1" /> Post
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {filteredPosts.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground text-sm">No posts yet. Be the first to share!</p>
          </div>
        ) : (
          filteredPosts.map((post, i) => (
            <motion.div
              key={post.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className="w-full border-b border-border/40"
            >
              <div className="p-3.5">
                <div className="flex gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    post.type === "verification"
                      ? "bg-primary/10 text-primary ring-1 ring-primary/20"
                      : "bg-secondary/10 text-secondary-foreground"
                  }`}>
                    {post.authorAvatar}
                  </div>
                  <div className="flex-1 min-w-0">
                    {post.type === "verification" && getVerificationBadge(post) && (
                      <div className="mb-2">
                        {getVerificationBadge(post)}
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                      <p className="font-semibold text-xs text-foreground truncate">{post.author}</p>
                      <span className="text-[10px] text-muted-foreground">·</span>
                      <span className="text-[10px] text-muted-foreground">{post.timestamp}</span>
                      {post.level && (
                        <span className="text-[9px] bg-muted/40 text-muted-foreground px-1.5 py-0.5 rounded-full font-medium">
                          {post.level}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-foreground leading-relaxed mb-2.5 line-clamp-3">{post.content}</p>
                    {post.mediaUrls && post.mediaUrls.length > 0 && (
                      <>
                        {post.mediaUrls.length === 1 ? (
                          <div className="relative mb-2.5 rounded-xl overflow-hidden">
                            <img src={post.mediaUrls[0]} alt="Post media" className="w-full h-48 object-cover" />
                            {post.mediaType === "video" && (
                              <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                                <div className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center">
                                  <Video size={16} className="text-foreground ml-0.5" />
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-1.5 mb-2.5">
                            {post.mediaUrls.map((url, idx) => (
                              <div key={idx} className="relative rounded-xl overflow-hidden">
                                <img src={url} alt={`Post media ${idx + 1}`} className="w-full h-36 object-cover" />
                                {post.mediaType === "video" && (
                                  <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                                    <div className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center">
                                      <Video size={16} className="text-foreground ml-0.5" />
                                    </div>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                    <div className="flex items-center gap-4 pt-2">
                      <button
                        onClick={() => toggleLike(post.id)}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-full transition-colors ${
                          post.isLiked ? "bg-destructive/10" : "hover:bg-muted/50"
                        }`}
                      >
                        <Heart
                          size={14}
                          className={post.isLiked ? "fill-destructive text-destructive" : "text-muted-foreground"}
                        />
                        <span className={`text-xs font-medium ${post.isLiked ? "text-destructive" : "text-muted-foreground"}`}>
                          {post.likes}
                        </span>
                      </button>
                      <button className="flex items-center gap-1 px-2.5 py-1 rounded-full hover:bg-muted/50 transition-colors">
                        <MessageCircle size={14} className="text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">{post.comments}</span>
                      </button>
                      <button className="flex items-center gap-1 px-2.5 py-1 rounded-full hover:bg-muted/50 transition-colors">
                        <Share2 size={14} className="text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">{post.shares}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>

      <AnimatePresence>
        {showFab && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 20 }}
            onClick={() => setShowCompose(true)}
            className="fixed bottom-6 right-5 w-14 h-14 bg-primary text-primary-foreground rounded-full shadow-xl shadow-primary/25 flex items-center justify-center z-40"
          >
            <Plus size={22} />
          </motion.button>
        )}
      </AnimatePresence>

      <BottomNav />
    </div>
  );
};

export default HomePage;