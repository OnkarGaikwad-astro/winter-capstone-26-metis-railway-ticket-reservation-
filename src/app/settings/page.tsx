"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Settings,
  User,
  Bell,
  CreditCard,
  Armchair,
  CheckCircle2,
  LogOut,
  Users,
  Plus,
  Trash2,
} from "lucide-react";
import { useApp } from "@/components/ThemeProvider";

export interface SavedPassenger {
  id: string;
  name: string;
  age: number;
  gender: "MALE" | "FEMALE" | "OTHER";
}

interface TravelPreferences {
  preferredBerth: "LOWER" | "MIDDLE" | "UPPER" | "SIDE_LOWER" | "WINDOW";
  defaultClass: "1A" | "2A" | "3A" | "SL" | "CC";
  defaultPayment: "UPI" | "CARD" | "NETBANKING";
  savedUpi: string;
  liveTrackingAutoRefresh: boolean;
  pnrAlerts: boolean;
}

const DEFAULT_PREFS: TravelPreferences = {
  preferredBerth: "LOWER",
  defaultClass: "2A",
  defaultPayment: "UPI",
  savedUpi: "onkar@okicici",
  liveTrackingAutoRefresh: true,
  pnrAlerts: true,
};

export default function SettingsPage() {
  const { user, openAuthModal, logout } = useApp();
  const [prefs, setPrefs] = useState<TravelPreferences>(DEFAULT_PREFS);
  const [saved, setSaved] = useState(false);

  const [savedPassengers, setSavedPassengers] = useState<SavedPassenger[]>([]);
  const [newPaxName, setNewPaxName] = useState("");
  const [newPaxAge, setNewPaxAge] = useState<number>(22);
  const [newPaxGender, setNewPaxGender] = useState<"MALE" | "FEMALE" | "OTHER">("MALE");

  useEffect(() => {
    try {
      const raw = localStorage.getItem("velorail-preferences");
      if (raw) {
        setPrefs({ ...DEFAULT_PREFS, ...JSON.parse(raw) });
      }
      const paxRaw = localStorage.getItem("velorail-saved-passengers");
      if (paxRaw) {
        setSavedPassengers(JSON.parse(paxRaw));
      } else {
        const starter: SavedPassenger[] = [
          { id: "pax_1", name: "Onkar Kulkarni", age: 21, gender: "MALE" },
          { id: "pax_2", name: "Aarav Mehta", age: 21, gender: "MALE" },
        ];
        setSavedPassengers(starter);
        localStorage.setItem("velorail-saved-passengers", JSON.stringify(starter));
      }
    } catch {
      // Ignore malformed storage
    }
  }, []);

  const handleAddPassenger = () => {
    const trimmed = newPaxName.trim();
    if (trimmed.length < 2) return;
    const next: SavedPassenger[] = [
      ...savedPassengers,
      {
        id: `pax_${Date.now()}`,
        name: trimmed,
        age: Math.min(120, Math.max(1, Number(newPaxAge) || 22)),
        gender: newPaxGender,
      },
    ];
    setSavedPassengers(next);
    localStorage.setItem("velorail-saved-passengers", JSON.stringify(next));
    setNewPaxName("");
    setNewPaxAge(22);
  };

  const handleRemovePassenger = (id: string) => {
    const next = savedPassengers.filter((p) => p.id !== id);
    setSavedPassengers(next);
    localStorage.setItem("velorail-saved-passengers", JSON.stringify(next));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem("velorail-preferences", JSON.stringify(prefs));
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div>
        <h1 className="text-3xl font-semibold heading-tight">Settings</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Manage your passenger profile, berth preferences, and payment defaults.
        </p>
      </div>

      {/* Account Card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="liquid-glass-elevated rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] flex items-center justify-center text-lg font-bold">
            {user ? user.name.charAt(0).toUpperCase() : <User className="w-5 h-5" />}
          </div>
          <div>
            <div className="text-base font-semibold">
              {user ? user.name : "Guest Passenger"}
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              {user
                ? `${user.email} · ${user.role === "ADMIN" ? "Administrator" : "Passenger"}`
                : "Sign in to sync your bookings and PNR passes"}
            </div>
          </div>
        </div>

        {user ? (
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 rounded-2xl liquid-glass-pill text-xs font-medium text-rose-600 hover:bg-rose-500/10 inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        ) : (
          <button
            type="button"
            onClick={openAuthModal}
            className="px-5 py-2.5 rounded-2xl btn-primary text-xs font-medium cursor-pointer self-start sm:self-auto"
          >
            Sign In
          </button>
        )}
      </motion.div>

      {/* Travel Preferences Form */}
      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Berth & Class Preferences */}
          <div className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold heading-tight flex items-center gap-2">
              <Armchair className="w-4 h-4 text-[var(--accent-blue)]" />
              Berth & Class Defaults
            </h2>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                Preferred Berth
              </label>
              <select
                value={prefs.preferredBerth}
                onChange={(e) =>
                  setPrefs({
                    ...prefs,
                    preferredBerth: e.target.value as TravelPreferences["preferredBerth"],
                  })
                }
                className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm"
              >
                <option value="LOWER">Lower Berth (LB)</option>
                <option value="MIDDLE">Middle Berth (MB)</option>
                <option value="UPPER">Upper Berth (UB)</option>
                <option value="SIDE_LOWER">Side Lower (SL)</option>
                <option value="WINDOW">Window Seat (CC)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                Default Travel Class
              </label>
              <select
                value={prefs.defaultClass}
                onChange={(e) =>
                  setPrefs({
                    ...prefs,
                    defaultClass: e.target.value as TravelPreferences["defaultClass"],
                  })
                }
                className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm"
              >
                <option value="1A">AC First Class (1A)</option>
                <option value="2A">AC 2 Tier (2A)</option>
                <option value="3A">AC 3 Tier (3A)</option>
                <option value="SL">Sleeper (SL)</option>
                <option value="CC">AC Chair Car (CC)</option>
              </select>
            </div>
          </div>

          {/* Payment & Alerts */}
          <div className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold heading-tight flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[var(--accent-blue)]" />
              Payment & Notifications
            </h2>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                Default Payment Method
              </label>
              <select
                value={prefs.defaultPayment}
                onChange={(e) =>
                  setPrefs({
                    ...prefs,
                    defaultPayment: e.target.value as TravelPreferences["defaultPayment"],
                  })
                }
                className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm"
              >
                <option value="UPI">UPI (Instant)</option>
                <option value="CARD">Debit / Credit Card</option>
                <option value="NETBANKING">NetBanking</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                Saved UPI ID
              </label>
              <input
                type="text"
                value={prefs.savedUpi}
                onChange={(e) => setPrefs({ ...prefs, savedUpi: e.target.value })}
                placeholder="name@okicici"
                className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl liquid-glass-pill cursor-pointer">
                <span className="text-xs font-medium flex items-center gap-2">
                  <Bell className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                  PNR & Hold Expiry Alerts
                </span>
                <input
                  type="checkbox"
                  checked={prefs.pnrAlerts}
                  onChange={(e) =>
                    setPrefs({ ...prefs, pnrAlerts: e.target.checked })
                  }
                  className="w-4 h-4 accent-[var(--accent-blue)] cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl liquid-glass-pill cursor-pointer">
                <span className="text-xs font-medium flex items-center gap-2">
                  <Settings className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                  Auto-Refresh Live Train Status
                </span>
                <input
                  type="checkbox"
                  checked={prefs.liveTrackingAutoRefresh}
                  onChange={(e) =>
                    setPrefs({
                      ...prefs,
                      liveTrackingAutoRefresh: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-[var(--accent-blue)] cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          {saved && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-500/15 px-3 py-1.5 rounded-full">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Preferences saved
            </span>
          )}
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="submit"
            className="px-6 py-2.5 rounded-2xl btn-primary text-sm font-medium cursor-pointer"
          >
            Save Preferences
          </motion.button>
        </div>
      </form>

      {/* Saved Co-Passengers for Fast Reservation */}
      <div className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold heading-tight flex items-center gap-2">
            <Users className="w-4 h-4 text-[var(--accent-blue)]" />
            Saved Passengers (Fast Checkout)
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Add frequent co-passengers here to one-click fill passenger details during ticket checkout.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={newPaxName}
            onChange={(e) => setNewPaxName(e.target.value)}
            placeholder="Passenger Full Name"
            className="glass-input sm:col-span-5 rounded-2xl px-3.5 py-2.5 text-sm"
          />
          <input
            type="number"
            min={1}
            max={120}
            value={newPaxAge}
            onChange={(e) => setNewPaxAge(Number(e.target.value))}
            placeholder="Age"
            className="glass-input sm:col-span-2 rounded-2xl px-3.5 py-2.5 text-sm tabular-nums"
          />
          <select
            value={newPaxGender}
            onChange={(e) =>
              setNewPaxGender(e.target.value as "MALE" | "FEMALE" | "OTHER")
            }
            className="glass-input sm:col-span-3 rounded-2xl px-3 py-2.5 text-sm"
          >
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
            <option value="OTHER">Other</option>
          </select>
          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={handleAddPassenger}
            className="sm:col-span-2 py-2.5 px-4 rounded-2xl btn-primary text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add
          </motion.button>
        </div>

        {savedPassengers.length === 0 ? (
          <div className="liquid-glass-pill rounded-2xl p-4 text-center text-xs text-[var(--text-muted)]">
            No saved passengers yet. Add one above for instant checkout.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {savedPassengers.map((p) => (
              <div
                key={p.id}
                className="liquid-glass-pill rounded-2xl px-4 py-3 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-sm font-semibold">{p.name}</div>
                  <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {p.age} yrs · {p.gender}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemovePassenger(p.id)}
                  className="w-8 h-8 rounded-full hover:bg-rose-500/15 text-rose-600 flex items-center justify-center cursor-pointer"
                  title="Remove passenger"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
