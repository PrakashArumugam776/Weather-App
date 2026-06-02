/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import WeatherDashboard from "./components/WeatherDashboard.js";
import AuthModal from "./components/AuthModal.js";
import AdminPanel from "./components/AdminPanel.js";
import { SessionData } from "./types.js";
import { motion, AnimatePresence } from "motion/react";

export default function App() {
  const [session, setSession] = useState<SessionData | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [currentView, setCurrentView] = useState<"dashboard" | "admin">("dashboard");

  // Load session from localStorage on startup
  useEffect(() => {
    const savedSession = localStorage.getItem("climate_hub_session");
    if (savedSession) {
      try {
        setSession(JSON.parse(savedSession));
      } catch (err) {
        console.error("Failed to restore session registry", err);
      }
    }
  }, []);

  const handleAuthSuccess = (newSession: SessionData) => {
    setSession(newSession);
    localStorage.setItem("climate_hub_session", JSON.stringify(newSession));
  };

  const handleLogout = async () => {
    if (session) {
      try {
        // Notify backend server
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.token}`,
          },
        });
      } catch (e) {
        console.error("Logout request failed, cleaning client anyways");
      }
    }
    setSession(null);
    localStorage.removeItem("climate_hub_session");
    setCurrentView("dashboard");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-blue-500/10 selection:text-blue-700 font-sans antialiased">
      <AnimatePresence mode="wait">
        {currentView === "admin" && session?.user?.role === "admin" ? (
          <motion.div
            key="admin-view"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
          >
            <AdminPanel token={session.token} onBack={() => setCurrentView("dashboard")} />
          </motion.div>
        ) : (
          <motion.div
            key="dashboard-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            <WeatherDashboard
              session={session}
              onOpenAuth={() => setIsAuthModalOpen(true)}
              onLogout={handleLogout}
              onOpenAdmin={() => setCurrentView("admin")}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Popups and Modals */}
      <AnimatePresence>
        {isAuthModalOpen && (
          <AuthModal
            isOpen={isAuthModalOpen}
            onClose={() => setIsAuthModalOpen(false)}
            onAuthSuccess={handleAuthSuccess}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
