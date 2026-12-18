"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Loader2, KeyRound } from "lucide-react";
import { useApp } from "./ThemeProvider";
import { VeloRailLogo } from "./VeloRailLogo";

export function AuthModal() {
  const { authModalOpen, closeAuthModal, refreshUser } = useApp();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login" ? { email, password } : { name, email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed");
        return;
      }
      await refreshUser();
      closeAuthModal();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (demoEmail: string, demoPassword: string) => {
    setMode("login");
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  };

  return (
    <AnimatePresence>
      {authModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-md"
          onClick={closeAuthModal}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: "spring", stiffness: 320, damping: 28, mass: 0.9 }}
            onClick={(e) => e.stopPropagation()}
            className="liquid-glass-elevated w-full max-w-md rounded-3xl p-6 sm:p-7 relative"
          >
            <button
              onClick={closeAuthModal}
              className="absolute top-5 right-5 w-8 h-8 rounded-full liquid-glass-pill flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="mb-6 flex items-center gap-3">
              <VeloRailLogo className="w-10 h-10 shrink-0" />
              <div>
                <h2 className="text-xl font-semibold heading-tight">
                  {mode === "login" ? "Sign in to VeloRail" : "Create Passenger Account"}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {mode === "login"
                    ? "Access your bookings, seat holds, and instant PNR passes."
                    : "Join VeloRail for railway reservations."}
                </p>
              </div>
            </div>

            <div className="flex p-1 rounded-full liquid-glass-pill mb-5">
              {(["login", "register"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setMode(tab);
                    setError(null);
                  }}
                  className="relative flex-1 py-1.5 text-xs font-medium rounded-full cursor-pointer"
                >
                  {mode === tab && (
                    <motion.span
                      layoutId="auth-tab"
                      transition={{ type: "spring", stiffness: 340, damping: 28 }}
                      className="absolute inset-0 rounded-full btn-primary"
                    />
                  )}
                  <span
                    className={`relative z-10 capitalize transition-colors ${
                      mode === tab ? "text-white" : "text-[var(--text-secondary)]"
                    }`}
                  >
                    {tab}
                  </span>
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === "register" && (
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Onkar Kulkarni"
                    className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="onkar@iitgn.ac.in"
                  className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm"
                />
              </div>

              {error && (
                <div className="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2">
                  {error}
                </div>
              )}

              <motion.button
                whileTap={{ scale: 0.98 }}
                disabled={loading}
                type="submit"
                className="w-full py-2.5 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-sm font-medium shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {mode === "login" ? "Continue" : "Create Account"}
              </motion.button>
            </form>

            <div className="mt-5 pt-4 border-t border-[var(--glass-border)]">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)] mb-2">
                <KeyRound className="w-3 h-3 text-[#0066cc]" />
                Demo Accounts
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => quickFill("onkar@iitgn.ac.in", "User@123")}
                  className="px-2.5 py-1 rounded-full liquid-glass-pill text-[11px] hover:bg-white/70 dark:hover:bg-white/10 cursor-pointer"
                >
                  Passenger (Onkar)
                </button>
                <button
                  type="button"
                  onClick={() => quickFill("aarav@iitgn.ac.in", "User@123")}
                  className="px-2.5 py-1 rounded-full liquid-glass-pill text-[11px] hover:bg-white/70 dark:hover:bg-white/10 cursor-pointer"
                >
                  Passenger (Aarav)
                </button>
                <button
                  type="button"
                  onClick={() => quickFill("admin@velorail.in", "Admin@123")}
                  className="px-2.5 py-1 rounded-full liquid-glass-pill text-[11px] hover:bg-white/70 dark:hover:bg-white/10 cursor-pointer"
                >
                  Admin Console
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
