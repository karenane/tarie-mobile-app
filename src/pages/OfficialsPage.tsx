import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Phone, Mail, Calendar, ChevronDown, ChevronRight, Users, Building } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import BottomNav from "@/components/BottomNav";

interface Official {
  id: string;
  name: string;
  title: string;
  role: "governor" | "senator" | "representative" | "chairman" | "ward_leader";
  state: string;
  lga?: string;
  ward?: string;
  party: string;
  electedDate: string;
  phone?: string;
  email?: string;
  photo: string;
  bio: string;
}

const OFFICIALS: Official[] = [
  // Delta State Officials
  { id: "d1", name: "Rt. Hon. Sheriff Oborevwori", title: "Executive Governor", role: "governor", state: "Delta", party: "PDP", electedDate: "March 2023", phone: "+234 800 100 0001", email: "governor@deltastate.gov.ng", photo: "SO", bio: "Serving as the Executive Governor of Delta State under the M.O.R.E. agenda — Meaningful Development, Opportunities for All, Realistic Reforms, and Enhanced Peace & Security." },
  { id: "d2", name: "Sen. Joel-Onowakpo Thomas", title: "Senator, Delta South", role: "senator", state: "Delta", party: "APC", electedDate: "February 2023", email: "j.thomas@nass.gov.ng", photo: "JT", bio: "Representing Delta South Senatorial District at the National Assembly, championing oil-producing communities' development." },
  { id: "d3", name: "Sen. Ned Nwoko", title: "Senator, Delta North", role: "senator", state: "Delta", party: "PDP", electedDate: "February 2023", email: "n.nwoko@nass.gov.ng", photo: "NN", bio: "Representing Delta North Senatorial District, known for malaria eradication initiatives and youth empowerment." },
  { id: "d4", name: "Sen. Ovie Omo-Agege", title: "Senator, Delta Central", role: "senator", state: "Delta", party: "APC", electedDate: "February 2023", email: "o.omoagege@nass.gov.ng", photo: "OA", bio: "Former Deputy Senate President, representing Delta Central Senatorial District." },
  { id: "d5", name: "Hon. Erhiatake Ibori-Suenu", title: "House of Reps, Ethiope Federal Constituency", role: "representative", state: "Delta", lga: "Ethiope East", party: "PDP", electedDate: "February 2023", photo: "EI", bio: "Federal Representative for Ethiope East/West, focusing on constituency development and women empowerment." },
  { id: "d6", name: "Hon. Ben Igbakpa", title: "House of Reps, Ethiope Federal Constituency", role: "representative", state: "Delta", lga: "Sapele", party: "PDP", electedDate: "February 2023", email: "b.igbakpa@nass.gov.ng", photo: "BI", bio: "Representing Sapele/Okpe/Uvwie Federal Constituency at the National Assembly." },
  { id: "d7", name: "Hon. Engr. Julius Egbedi", title: "Chairman, Bomadi LGA", role: "chairman", state: "Delta", lga: "Bomadi", party: "PDP", electedDate: "July 2023", phone: "+234 800 100 0007", photo: "JE", bio: "Local Government Chairman driving grassroots development in Bomadi." },
  { id: "d8", name: "Hon. Itiako Ikpokpo", title: "Chairman, Ethiope East LGA", role: "chairman", state: "Delta", lga: "Ethiope East", party: "PDP", electedDate: "July 2023", phone: "+234 800 100 0008", photo: "II", bio: "Chairman of Ethiope East LGA, focused on rural infrastructure and education." },
  { id: "d9", name: "Chief Akpevwe Oghenero", title: "Ward Leader, Ughelli Ward 6", role: "ward_leader", state: "Delta", lga: "Ughelli North", ward: "Ward 6", party: "PDP", electedDate: "June 2023", phone: "+234 800 100 0009", photo: "AO", bio: "Community leader and ward organizer serving Ughelli North Ward 6." },
  { id: "d10", name: "Chief Ebiere Orovwuje", title: "Ward Leader, Warri Ward 3", role: "ward_leader", state: "Delta", lga: "Warri South", ward: "Ward 3", party: "PDP", electedDate: "June 2023", phone: "+234 800 100 0010", photo: "EO", bio: "Grassroots mobilizer and community advocate in Warri South." },

  // Lagos
  { id: "1", name: "Hon. Babajide Sanwo-Olu", title: "Executive Governor", role: "governor", state: "Lagos", party: "APC", electedDate: "March 2023", phone: "+234 800 000 0001", email: "governor@lagosstate.gov.ng", photo: "BS", bio: "Serving as the Governor of Lagos State, focused on the T.H.E.M.E.S. agenda for development." },
  { id: "2", name: "Sen. Tokunbo Abiru", title: "Senator, Lagos East", role: "senator", state: "Lagos", party: "APC", electedDate: "February 2023", phone: "+234 800 000 0002", email: "t.abiru@nass.gov.ng", photo: "TA", bio: "Representing Lagos East Senatorial District at the National Assembly." },
  { id: "3", name: "Hon. Mojeed Fatai", title: "House of Reps, Ikeja Federal Constituency", role: "representative", state: "Lagos", lga: "Ikeja", party: "APC", electedDate: "February 2023", email: "m.fatai@nass.gov.ng", photo: "MF", bio: "Federal Representative for Ikeja, championing youth development and infrastructure." },
  { id: "4", name: "Hon. Kolade Alabi", title: "Chairman, Bariga LCDA", role: "chairman", state: "Lagos", lga: "Surulere", party: "APC", electedDate: "July 2023", phone: "+234 800 000 0004", photo: "KA", bio: "Local Government Chairman focused on community-driven development." },

  // Kano
  { id: "5", name: "Alhaji Musa Garba", title: "Ward Leader, Dala Ward 3", role: "ward_leader", state: "Kano", lga: "Dala", ward: "Ward 3", party: "NNPP", electedDate: "June 2023", phone: "+234 800 000 0005", photo: "MG", bio: "Community organizer and ward leader serving the grassroots." },

  // Abuja FCT
  { id: "6", name: "Hon. Nyesom Wike", title: "FCT Minister", role: "representative", state: "Abuja FCT", party: "PDP", electedDate: "August 2023", email: "n.wike@fct.gov.ng", photo: "NW", bio: "Serving as the Minister of the Federal Capital Territory." },
  { id: "7", name: "Hon. Aisha Bello", title: "Chairwoman, Gwagwalada Area Council", role: "chairman", state: "Abuja FCT", lga: "Gwagwalada", party: "APC", electedDate: "April 2023", phone: "+234 800 000 0007", photo: "AB", bio: "First female chair of Gwagwalada, focused on women's empowerment." },
  { id: "8", name: "Sen. Ireti Kingibe", title: "Senator, FCT", role: "senator", state: "Abuja FCT", party: "LP", electedDate: "February 2023", email: "i.kingibe@nass.gov.ng", photo: "IK", bio: "Representing the FCT at the National Assembly." },
];

const roleColors: Record<string, string> = {
  governor: "bg-primary/10 text-primary",
  senator: "bg-accent/20 text-accent-foreground",
  representative: "bg-secondary text-secondary-foreground",
  chairman: "bg-muted text-muted-foreground",
  ward_leader: "bg-destructive/10 text-destructive",
};

const roleLabels: Record<string, string> = {
  governor: "Governor",
  senator: "Senator",
  representative: "Representative",
  chairman: "LG Chairman",
  ward_leader: "Ward Leader",
};

const OfficialsPage = () => {
  const { user } = useApp();
  const [search, setSearch] = useState("");
  const [selectedRole, setSelectedRole] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [collapsedStates, setCollapsedStates] = useState<Set<string>>(new Set());

  const userState = user?.state || "";

  const filtered = OFFICIALS.filter((o) => {
    const matchesSearch =
      o.name.toLowerCase().includes(search.toLowerCase()) ||
      o.title.toLowerCase().includes(search.toLowerCase()) ||
      o.state.toLowerCase().includes(search.toLowerCase());
    const matchesRole = selectedRole === "all" || o.role === selectedRole;
    return matchesSearch && matchesRole;
  });

  const grouped = filtered.reduce<Record<string, Official[]>>((acc, o) => {
    (acc[o.state] = acc[o.state] || []).push(o);
    return acc;
  }, {});

  const sortedStates = Object.keys(grouped).sort((a, b) => {
    if (a === userState) return -1;
    if (b === userState) return 1;
    return a.localeCompare(b);
  });

  const toggleState = (state: string) => {
    setCollapsedStates((prev) => {
      const next = new Set(prev);
      if (next.has(state)) next.delete(state);
      else next.add(state);
      return next;
    });
  };

  const roles = [
    { key: "all", label: "All" },
    { key: "governor", label: "Governor" },
    { key: "senator", label: "Senator" },
    { key: "representative", label: "Reps" },
    { key: "chairman", label: "Chairman" },
    { key: "ward_leader", label: "Ward" },
  ];

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <div className="bg-gradient-to-br from-primary/5 via-background to-accent/5">
        <div className="px-5 pt-12 pb-2">
          <div className="flex items-center gap-3 mb-1">
            <div>
              <h1 className="text-lg font-bold text-foreground">Officials</h1>
              <p className="text-[10px] text-muted-foreground tracking-wide uppercase">Your elected representatives</p>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="px-5 pb-3">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search officials..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 h-11 bg-card border-border rounded-2xl"
            />
          </div>
        </div>

        {/* Role filters */}
        <div className="px-5 pb-4 flex gap-2 overflow-x-auto no-scrollbar">
          {roles.map((r) => (
            <button
              key={r.key}
              onClick={() => setSelectedRole(r.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap border ${
                selectedRole === r.key
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-muted-foreground border-border"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Officials list grouped by state - COLLAPSIBLE */}
      <div className="px-5 space-y-4 pt-2">
        {sortedStates.map((state) => {
          const isCollapsed = collapsedStates.has(state);
          return (
            <div key={state}>
              <button
                onClick={() => toggleState(state)}
                className="w-full flex items-center gap-2 mb-2 group"
              >
                <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Building size={14} className="text-primary" />
                </div>
                <h2 className="text-sm font-bold text-foreground">{state}</h2>
                {state === userState && (
                  <span className="text-[9px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-bold uppercase">
                    Your State
                  </span>
                )}
                <span className="text-xs text-muted-foreground ml-auto mr-2">{grouped[state].length}</span>
                <motion.div
                  animate={{ rotate: isCollapsed ? 0 : 180 }}
                  transition={{ duration: 0.2 }}
                >
                  <ChevronDown size={16} className="text-muted-foreground" />
                </motion.div>
              </button>

              <AnimatePresence initial={false}>
                {!isCollapsed && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="overflow-hidden"
                  >
                    <div className="space-y-2.5">
                      {grouped[state].map((official, i) => (
                        <motion.div
                          key={official.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.03 }}
                          className="bg-card border border-border rounded-2xl overflow-hidden"
                        >
                          <button
                            onClick={() => setExpandedId(expandedId === official.id ? null : official.id)}
                            className="w-full p-4 flex items-center gap-3 text-left"
                          >
                            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary font-bold text-sm flex-shrink-0">
                              {official.photo}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-semibold text-sm text-foreground truncate">{official.name}</p>
                                <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase ${roleColors[official.role]}`}>
                                  {roleLabels[official.role]}
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground truncate">{official.title}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{official.party}</span>
                                {official.lga && (
                                  <span className="text-[10px] text-muted-foreground">{official.lga}</span>
                                )}
                              </div>
                            </div>
                            <ChevronRight
                              size={16}
                              className={`text-muted-foreground transition-transform flex-shrink-0 ${
                                expandedId === official.id ? "rotate-90" : ""
                              }`}
                            />
                          </button>

                          <AnimatePresence>
                            {expandedId === official.id && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="border-t border-border overflow-hidden"
                              >
                                <div className="p-4 space-y-3">
                                  <p className="text-sm text-muted-foreground leading-relaxed">{official.bio}</p>
                                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <Calendar size={12} />
                                    <span>Elected: {official.electedDate}</span>
                                  </div>
                                  <div className="flex gap-2">
                                    {official.phone && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="rounded-full text-xs flex-1"
                                        onClick={(e) => { e.stopPropagation(); window.open(`tel:${official.phone}`); }}
                                      >
                                        <Phone size={12} className="mr-1" /> Call
                                      </Button>
                                    )}
                                    {official.email && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="rounded-full text-xs flex-1"
                                        onClick={(e) => { e.stopPropagation(); window.open(`mailto:${official.email}`); }}
                                      >
                                        <Mail size={12} className="mr-1" /> Email
                                      </Button>
                                    )}
                                    <Button
                                      size="sm"
                                      className="rounded-full text-xs flex-1"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      Contact
                                    </Button>
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}

        {sortedStates.length === 0 && (
          <div className="text-center py-16">
            <Users size={48} className="text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground text-sm">No officials found</p>
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
};

export default OfficialsPage;
