"use client";

import React, { useEffect, useState, useCallback, use } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Clock,
  Loader2,
  ShieldCheck,
  ArrowRight,
  Check,
  Wand2,
} from "lucide-react";
import { useApp } from "@/components/ThemeProvider";
import { getTodayIsoDate, getBerthInfo, getStationCode } from "@/lib/stations";
import { formatDuration, formatInr, travelClassFullName } from "@/lib/booking-helpers";

interface CoachInfo {
  id: string;
  coachCode: string;
  travelClass: string;
  totalSeats: number;
  baseFare: number;
  availableSeats: number;
}

interface SeatItem {
  id: string;
  seatNumber: number;
  status: "AVAILABLE" | "HELD" | "BOOKED";
  holdExpiresAt: string | null;
}

interface TrainDetail {
  id: string;
  trainNumber: string;
  name: string;
  sourceStation: string;
  destStation: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
}

export default function TrainSeatMapPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: trainId } = use(params);
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, openAuthModal } = useApp();

  const date = searchParams.get("date") || getTodayIsoDate();
  const [train, setTrain] = useState<TrainDetail | null>(null);
  const [coaches, setCoaches] = useState<CoachInfo[]>([]);
  const [activeCoach, setActiveCoach] = useState<CoachInfo | null>(null);
  const [seats, setSeats] = useState<SeatItem[]>([]);
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [holding, setHolding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSeatMap = useCallback(
    async (coachId?: string) => {
      setLoading(true);
      setError(null);
      try {
        const qs = new URLSearchParams({ date });
        if (coachId) qs.set("coachId", coachId);
        const res = await fetch(
          `/api/trains/${trainId}/seats?${qs.toString()}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not load seats");
          return;
        }
        setTrain(data.train);
        setCoaches(data.coaches);
        setActiveCoach(data.activeCoach);
        setSeats(data.seats);
      } catch {
        setError("Network error while loading seat map");
      } finally {
        setLoading(false);
      }
    },
    [trainId, date]
  );

  useEffect(() => {
    loadSeatMap();
  }, [loadSeatMap]);

  // Real-time availability polling every 5 seconds
  useEffect(() => {
    const interval = setInterval(async () => {
      if (!activeCoach?.id) return;
      try {
        const qs = new URLSearchParams({ date, coachId: activeCoach.id });
        const res = await fetch(`/api/trains/${trainId}/seats?${qs.toString()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          setCoaches(data.coaches);
          setSeats(data.seats);
        }
      } catch {
        // Ignore transient polling errors
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [trainId, date, activeCoach?.id]);

  const handleCoachChange = (coachId: string) => {
    setSelectedSeatIds([]);
    loadSeatMap(coachId);
  };

  const toggleSeat = (seat: SeatItem) => {
    if (seat.status !== "AVAILABLE") return;
    setError(null);
    setSelectedSeatIds((prev) => {
      if (prev.includes(seat.id)) {
        return prev.filter((id) => id !== seat.id);
      }
      if (prev.length >= 6) {
        setError("Maximum 6 seats can be held in a single reservation.");
        return prev;
      }
      return [...prev, seat.id];
    });
  };

  const autoPickPreferred = () => {
    if (!activeCoach) return;
    const preferred = seats.find((s) => {
      if (s.status !== "AVAILABLE" || selectedSeatIds.includes(s.id)) return false;
      const b = getBerthInfo(activeCoach.travelClass, s.seatNumber);
      return b.short === "LB" || b.short === "W";
    });
    const fallback = seats.find(
      (s) => s.status === "AVAILABLE" && !selectedSeatIds.includes(s.id)
    );
    const pick = preferred || fallback;
    if (pick) toggleSeat(pick);
  };

  const handleHoldSeats = async () => {
    if (!user) {
      openAuthModal();
      return;
    }
    if (selectedSeatIds.length === 0) return;

    setHolding(true);
    setError(null);
    try {
      const res = await fetch("/api/bookings/hold", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trainId,
          journeyDate: date,
          seatIds: selectedSeatIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to hold selected seats");
        await loadSeatMap(activeCoach?.id);
        setSelectedSeatIds([]);
        return;
      }
      router.push(`/checkout/${data.booking.id}`);
    } catch {
      setError("Network error while holding seats");
    } finally {
      setHolding(false);
    }
  };

  const totalFare = selectedSeatIds.length * (activeCoach?.baseFare || 0);
  const cls = activeCoach?.travelClass || "3A";
  const baySize = cls === "CC" ? 5 : cls === "2A" ? 6 : cls === "1A" ? 4 : 8;

  const renderSeatPill = (seat: SeatItem) => {
    const isSelected = selectedSeatIds.includes(seat.id);
    const isAvailable = seat.status === "AVAILABLE";
    const isHeld = seat.status === "HELD";
    const isBooked = seat.status === "BOOKED";
    const berth = getBerthInfo(cls, seat.seatNumber);

    return (
      <motion.button
        key={seat.id}
        type="button"
        whileHover={isAvailable ? { scale: 1.07, y: -2 } : undefined}
        whileTap={isAvailable ? { scale: 0.90 } : undefined}
        transition={{ type: "spring", stiffness: 380, damping: 24 }}
        disabled={!isAvailable}
        onClick={() => toggleSeat(seat)}
        className={`relative h-14 rounded-2xl px-2 flex flex-col items-center justify-center transition-all ${
          isSelected
            ? "btn-primary shadow-md cursor-pointer"
            : isAvailable
            ? "liquid-glass-pill liquid-glass-interactive hover:bg-white/85 dark:hover:bg-white/15 text-[var(--text-primary)] cursor-pointer"
            : isHeld
            ? "bg-amber-400/20 border border-amber-500/35 text-amber-700 dark:text-amber-300 cursor-not-allowed"
            : "bg-slate-400/15 border border-slate-400/20 text-[var(--text-muted)] line-through cursor-not-allowed"
        }`}
        title={
          isBooked
            ? `Seat ${seat.seatNumber} (${berth.full}) — Booked`
            : isHeld
            ? `Seat ${seat.seatNumber} (${berth.full}) — Temporarily Held`
            : `Seat ${seat.seatNumber} (${berth.full}) — Available`
        }
      >
        <div className="flex items-center gap-1 text-xs font-bold tabular-nums leading-none">
          {isSelected && <Check className="w-3 h-3" />}
          {seat.seatNumber.toString().padStart(2, "0")}
        </div>
        <span
          className={`text-[9px] font-semibold uppercase tracking-wider mt-1 ${
            isSelected ? "text-white/85" : "text-[var(--text-muted)]"
          }`}
        >
          {berth.short}
        </span>
      </motion.button>
    );
  };

  return (
    <div className="space-y-6 pb-28">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] liquid-glass-pill px-3.5 py-2 rounded-full"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Trains
        </Link>
        <div className="text-xs text-[var(--text-muted)] tabular-nums">
          Journey Date:{" "}
          <span className="font-semibold text-[var(--text-primary)]">{date}</span>
        </div>
      </div>

      {/* Train Summary Card */}
      {train && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="liquid-glass rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#0071E3]/12 text-[#0071E3] text-xs font-semibold tabular-nums">
                #{train.trainNumber}
              </span>
              <h1 className="text-xl font-semibold heading-tight">{train.name}</h1>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {train.sourceStation} ({getStationCode(train.sourceStation)}) →{" "}
              {train.destStation} ({getStationCode(train.destStation)})
            </p>
          </div>
          <div className="flex items-center gap-5 tabular-nums">
            <div>
              <div className="text-lg font-semibold">{train.departureTime}</div>
              <div className="text-[11px] text-[var(--text-muted)]">Departs</div>
            </div>
            <div className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
              <Clock className="w-3.5 h-3.5" />
              {formatDuration(train.durationMinutes)}
            </div>
            <div className="text-right">
              <div className="text-lg font-semibold">{train.arrivalTime}</div>
              <div className="text-[11px] text-[var(--text-muted)]">Arrives</div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Floating Coach Selector Bar */}
      <div className="liquid-glass rounded-2xl p-2 flex items-center gap-2 overflow-x-auto">
        {coaches.map((coach) => {
          const isActive = activeCoach?.id === coach.id;
          return (
            <button
              key={coach.id}
              onClick={() => handleCoachChange(coach.id)}
              className="relative px-4 py-2.5 rounded-xl text-left min-w-[136px] cursor-pointer transition-colors"
            >
              {isActive && (
                <motion.span
                  layoutId="active-coach-pill"
                  transition={{ type: "spring", stiffness: 340, damping: 28 }}
                  className="absolute inset-0 rounded-xl btn-primary"
                />
              )}
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      isActive ? "text-white" : "text-[var(--text-primary)]"
                    }`}
                  >
                    {coach.coachCode} · {coach.travelClass}
                  </span>
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      isActive ? "text-white/95" : "text-[var(--accent-blue)]"
                    }`}
                  >
                    {formatInr(coach.baseFare)}
                  </span>
                </div>
                <div
                  className={`text-[11px] tabular-nums mt-0.5 ${
                    isActive ? "text-white/80" : "text-[var(--text-muted)]"
                  }`}
                >
                  {coach.availableSeats} / {coach.totalSeats} available
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 px-4 py-3 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Coach Seat Map */}
      <div className="liquid-glass rounded-3xl p-5 sm:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold heading-tight">
              {activeCoach
                ? `${activeCoach.coachCode} — ${travelClassFullName(activeCoach.travelClass)}`
                : "Coach Layout"}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              LB: Lower · MB: Middle · UB: Upper · SL/SU: Side Berths · W/A: Window/Aisle
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={autoPickPreferred}
              className="px-3 py-1.5 rounded-full liquid-glass-pill text-xs font-medium text-[#0071E3] hover:bg-white/80 dark:hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              Auto-Pick {cls === "CC" ? "Window" : "Lower Berth"}
            </button>
          </div>
        </div>

        {/* Legend & Coach Direction */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--glass-border)] text-[11px] text-[var(--text-secondary)]">
          <div className="flex items-center gap-2 font-medium text-[var(--text-muted)]">
            <span>← Engine</span>
            <span className="px-2 py-0.5 rounded-full liquid-glass-pill">
              Coach {activeCoach?.coachCode}
            </span>
            <span>Guard →</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-md liquid-glass-pill border border-slate-300/60 dark:border-white/20" />
              Available
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-md bg-[#0071E3]" />
              Selected
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-md bg-amber-400/35 border border-amber-500/40" />
              Held
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-md bg-slate-400/25 border border-slate-400/30" />
              Booked
            </span>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-3">
            {Array.from({ length: 24 }).map((_, i) => (
              <div key={i} className="h-14 rounded-2xl liquid-glass-pill animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {Array.from({ length: Math.ceil(seats.length / baySize) }).map(
              (_, bayIdx) => {
                const baySeats = seats.slice(
                  bayIdx * baySize,
                  bayIdx * baySize + baySize
                );

                if (cls === "CC") {
                  // 3 + 2 Chair Car layout
                  const left = baySeats.slice(0, 3);
                  const right = baySeats.slice(3, 5);
                  return (
                    <div
                      key={bayIdx}
                      className="grid grid-cols-7 gap-2 max-w-xl mx-auto items-center"
                    >
                      <div className="col-span-3 grid grid-cols-3 gap-2">
                        {left.map(renderSeatPill)}
                      </div>
                      <div className="col-span-1 text-center text-[10px] font-medium text-[var(--text-muted)] tabular-nums">
                        R{bayIdx + 1}
                      </div>
                      <div className="col-span-3 grid grid-cols-2 gap-2">
                        {right.map(renderSeatPill)}
                      </div>
                    </div>
                  );
                }

                if (cls === "1A") {
                  // 2+2 Private Cabin layout
                  const left = baySeats.slice(0, 2);
                  const right = baySeats.slice(2, 4);
                  return (
                    <div
                      key={bayIdx}
                      className="liquid-glass-pill rounded-2xl p-3 max-w-xl mx-auto grid grid-cols-5 gap-2 items-center"
                    >
                      <div className="col-span-2 grid grid-cols-2 gap-2">
                        {left.map(renderSeatPill)}
                      </div>
                      <div className="col-span-1 text-center text-[10px] font-semibold text-[var(--text-muted)]">
                        Cabin {String.fromCharCode(65 + bayIdx)}
                      </div>
                      <div className="col-span-2 grid grid-cols-2 gap-2">
                        {right.map(renderSeatPill)}
                      </div>
                    </div>
                  );
                }

                // 3A / SL (8-berth bay: 6 main + 2 side) or 2A (6-berth bay: 4 main + 2 side)
                const mainCount = cls === "2A" ? 4 : 6;
                const mainBerths = baySeats.slice(0, mainCount);
                const sideBerths = baySeats.slice(mainCount);

                return (
                  <div
                    key={bayIdx}
                    className="liquid-glass-pill rounded-2xl p-3 max-w-2xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
                  >
                    <div className="flex-1 space-y-1.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Bay {bayIdx + 1} · Main Compartment
                      </div>
                      <div
                        className={`grid gap-2 ${
                          cls === "2A" ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3 sm:grid-cols-6"
                        }`}
                      >
                        {mainBerths.map(renderSeatPill)}
                      </div>
                    </div>

                    <div className="hidden sm:block w-px h-14 bg-[var(--glass-border)]" />

                    <div className="sm:w-36 space-y-1.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Side Berths
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {sideBerths.map(renderSeatPill)}
                      </div>
                    </div>
                  </div>
                );
              }
            )}
          </div>
        )}
      </div>

      {/* Floating Bottom Summary Bar */}
      <AnimatePresence>
        {selectedSeatIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="fixed bottom-20 sm:bottom-5 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-1.5rem)] max-w-3xl"
          >
            <div className="liquid-glass-elevated rounded-3xl px-5 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-2xl bg-[#0071E3]/15 text-[#0071E3] flex items-center justify-center">
                  <ShieldCheck className="w-4.5 h-4.5" />
                </div>
                <div>
                  <div className="text-xs font-semibold tabular-nums">
                    {selectedSeatIds.length}{" "}
                    {selectedSeatIds.length === 1 ? "seat" : "seats"} selected ·{" "}
                    <span className="text-[#0071E3]">{formatInr(totalFare)}</span>
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate max-w-xs sm:max-w-md tabular-nums">
                    {selectedSeatIds
                      .map((id) => {
                        const s = seats.find((x) => x.id === id);
                        if (!s) return "";
                        return `${activeCoach?.coachCode} #${s.seatNumber} (${getBerthInfo(cls, s.seatNumber).short})`;
                      })
                      .filter(Boolean)
                      .join(", ")}
                  </div>
                </div>
              </div>

              <motion.button
                whileTap={{ scale: 0.97 }}
                disabled={holding}
                onClick={handleHoldSeats}
                className="w-full sm:w-auto px-5 py-2.5 rounded-2xl btn-primary text-xs font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {holding ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ArrowRight className="w-3.5 h-3.5" />
                )}
                {user ? "Hold Seats & Checkout" : "Sign In to Hold Seats"}
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
