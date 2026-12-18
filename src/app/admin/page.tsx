"use client";

import React, { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { ShieldAlert, Plus, Loader2, TrainFront, Activity, IndianRupee, Lock } from "lucide-react";
import { useApp } from "@/components/ThemeProvider";
import { formatInr } from "@/lib/booking-helpers";

interface AdminStats {
  totalTrains: number;
  totalCoaches: number;
  activeHeldSeats: number;
  totalRevenue: number;
  confirmedBookings: number;
  holdingBookings: number;
  cancelledBookings: number;
  expiredBookings: number;
}

interface AdminBooking {
  id: string;
  pnr: string;
  journeyDate: string;
  status: string;
  totalAmount: number;
  user: { name: string; email: string };
  train: { trainNumber: string; name: string };
}

export default function AdminPage() {
  const { user, authLoading, openAuthModal } = useApp();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recentBookings, setRecentBookings] = useState<AdminBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [trainNumber, setTrainNumber] = useState("");
  const [name, setName] = useState("");
  const [sourceStation, setSourceStation] = useState("Ahmedabad Jn");
  const [destStation, setDestStation] = useState("Mumbai Central");
  const [departureTime, setDepartureTime] = useState("08:00");
  const [arrivalTime, setArrivalTime] = useState("14:30");
  const [durationMinutes, setDurationMinutes] = useState(390);
  const [coachCode, setCoachCode] = useState("C1");
  const [travelClass, setTravelClass] = useState<"1A" | "2A" | "3A" | "SL" | "CC">("CC");
  const [totalSeats, setTotalSeats] = useState(32);
  const [baseFare, setBaseFare] = useState(1100);

  const loadOverview = useCallback(async () => {
    if (!user || user.role !== "ADMIN") {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
        setRecentBookings(data.recentBookings || []);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading) {
      loadOverview();
    }
  }, [authLoading, loadOverview]);

  const handleCreateTrain = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/trains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trainNumber,
          name,
          sourceStation,
          destStation,
          departureTime,
          arrivalTime,
          durationMinutes: Number(durationMinutes),
          coaches: [
            {
              coachCode,
              travelClass,
              totalSeats: Number(totalSeats),
              baseFare: Number(baseFare),
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create train");
        return;
      }
      setMessage(`Created train #${data.train.trainNumber} with 7-day inventory.`);
      setTrainNumber("");
      setName("");
      await loadOverview();
    } catch {
      setError("Network error");
    } finally {
      setCreating(false);
    }
  };

  if (!authLoading && (!user || user.role !== "ADMIN")) {
    return (
      <div className="max-w-lg mx-auto liquid-glass rounded-3xl p-8 text-center space-y-4">
        <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto" />
        <h1 className="text-xl font-semibold heading-tight">Admin Access Required</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          This console is protected by RBAC. Sign in with an <code className="font-semibold">ADMIN</code> account (<code className="font-semibold">admin@velorail.in</code>) to manage trains and inspect live holds.
        </p>
        {!user && (
          <button
            onClick={openAuthModal}
            className="px-5 py-2.5 rounded-full bg-[#0071E3] text-white text-xs font-medium cursor-pointer"
          >
            Sign In as Admin
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold heading-tight">Admin Operations Console</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Monitor live seat holds, revenue, and provision new railway routes.
        </p>
      </div>

      {loading || !stats ? (
        <div className="liquid-glass rounded-3xl p-10 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#0071E3]" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Total Revenue", value: formatInr(stats.totalRevenue), icon: IndianRupee },
              { label: "Confirmed Bookings", value: stats.confirmedBookings, icon: Activity },
              { label: "Active Held Seats", value: stats.activeHeldSeats, icon: Lock },
              { label: "Active Trains", value: `${stats.totalTrains} (${stats.totalCoaches} coaches)`, icon: TrainFront },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.label} className="liquid-glass rounded-3xl p-5 space-y-2">
                  <div className="flex items-center justify-between text-[var(--text-muted)]">
                    <span className="text-xs font-medium">{card.label}</span>
                    <Icon className="w-4 h-4 text-[#0071E3]" />
                  </div>
                  <div className="text-xl font-bold tabular-nums">{card.value}</div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Create Train Form */}
            <form
              onSubmit={handleCreateTrain}
              className="lg:col-span-5 liquid-glass rounded-3xl p-5 sm:p-6 space-y-3.5 h-fit"
            >
              <h2 className="text-base font-semibold heading-tight flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#0071E3]" />
                Provision New Train
              </h2>

              <div className="grid grid-cols-3 gap-2.5">
                <input
                  required
                  value={trainNumber}
                  onChange={(e) => setTrainNumber(e.target.value)}
                  placeholder="No. (e.g. 22901)"
                  className="glass-input rounded-xl px-3 py-2 text-xs tabular-nums"
                />
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Train Name"
                  className="glass-input col-span-2 rounded-xl px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  required
                  value={sourceStation}
                  onChange={(e) => setSourceStation(e.target.value)}
                  placeholder="Source Station"
                  className="glass-input rounded-xl px-3 py-2 text-xs"
                />
                <input
                  required
                  value={destStation}
                  onChange={(e) => setDestStation(e.target.value)}
                  placeholder="Destination Station"
                  className="glass-input rounded-xl px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <input
                  required
                  value={departureTime}
                  onChange={(e) => setDepartureTime(e.target.value)}
                  placeholder="08:00"
                  className="glass-input rounded-xl px-3 py-2 text-xs tabular-nums"
                />
                <input
                  required
                  value={arrivalTime}
                  onChange={(e) => setArrivalTime(e.target.value)}
                  placeholder="14:30"
                  className="glass-input rounded-xl px-3 py-2 text-xs tabular-nums"
                />
                <input
                  type="number"
                  required
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  placeholder="Mins"
                  className="glass-input rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>

              <div className="grid grid-cols-4 gap-2">
                <input
                  required
                  value={coachCode}
                  onChange={(e) => setCoachCode(e.target.value)}
                  placeholder="Coach"
                  className="glass-input rounded-xl px-2.5 py-2 text-xs"
                />
                <select
                  value={travelClass}
                  onChange={(e) =>
                    setTravelClass(e.target.value as "1A" | "2A" | "3A" | "SL" | "CC")
                  }
                  className="glass-input rounded-xl px-2 py-2 text-xs"
                >
                  {["1A", "2A", "3A", "SL", "CC"].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  required
                  min={8}
                  max={80}
                  value={totalSeats}
                  onChange={(e) => setTotalSeats(Number(e.target.value))}
                  placeholder="Seats"
                  className="glass-input rounded-xl px-2.5 py-2 text-xs tabular-nums"
                />
                <input
                  type="number"
                  required
                  min={50}
                  value={baseFare}
                  onChange={(e) => setBaseFare(Number(e.target.value))}
                  placeholder="Fare ₹"
                  className="glass-input rounded-xl px-2.5 py-2 text-xs tabular-nums"
                />
              </div>

              {error && (
                <div className="text-xs text-rose-600 bg-rose-500/10 rounded-xl px-3 py-2">
                  {error}
                </div>
              )}
              {message && (
                <div className="text-xs text-emerald-600 bg-emerald-500/10 rounded-xl px-3 py-2">
                  {message}
                </div>
              )}

              <motion.button
                whileTap={{ scale: 0.98 }}
                disabled={creating}
                type="submit"
                className="w-full py-2.5 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Create Train & 7-Day Inventory
              </motion.button>
            </form>

            {/* Recent Bookings / Holds */}
            <div className="lg:col-span-7 liquid-glass rounded-3xl p-5 sm:p-6 space-y-4">
              <h2 className="text-base font-semibold heading-tight">
                Live Reservation Ledger
              </h2>
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {recentBookings.map((b) => (
                  <div
                    key={b.id}
                    className="liquid-glass-pill rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold tabular-nums">
                        PNR {b.pnr} · #{b.train.trainNumber} {b.train.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {b.user.name} ({b.user.email}) · {b.journeyDate}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold tabular-nums">{formatInr(b.totalAmount)}</div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#0071E3]">
                        {b.status}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
