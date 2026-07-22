import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppProvider, useApp } from "@/context/AppContext";
import SplashScreen from "./pages/SplashScreen";
import Onboarding from "./pages/Onboarding";
import HomePage from "./pages/HomePage";
import ProfilePage from "./pages/ProfilePage";
import OngoingPage from "./pages/OngoingPage";
import AnnouncementsPage from "./pages/AnnouncementsPage";
import OfficialsPage from "./pages/OfficialsPage";
import ReportIssuesPage from "./pages/ReportIssuesPage";
import VoiceDemoPage from "./pages/VoiceDemoPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isOnboarded } = useApp();
  if (!isOnboarded) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const AppRoutes = () => {
  const { isOnboarded, hasSplashed, setHasSplashed } = useApp();

  if (!hasSplashed) {
    return <SplashScreen onComplete={() => setHasSplashed(true)} />;
  }

  return (
    <Routes>
      <Route path="/" element={isOnboarded ? <Navigate to="/home" replace /> : <Onboarding />} />
      <Route path="/home" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
      <Route path="/ongoing" element={<ProtectedRoute><OngoingPage /></ProtectedRoute>} />
      <Route path="/reports" element={<ProtectedRoute><ReportIssuesPage /></ProtectedRoute>} />
      <Route path="/officials" element={<ProtectedRoute><OfficialsPage /></ProtectedRoute>} />
      <Route path="/announcements" element={<ProtectedRoute><AnnouncementsPage /></ProtectedRoute>} />
      <Route path="/voice-demo" element={<ProtectedRoute><VoiceDemoPage /></ProtectedRoute>} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

const App = () => (
  <div className="mobile-frame">
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <AppProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AppProvider>
      </TooltipProvider>
    </QueryClientProvider>
  </div>
);

export default App;
