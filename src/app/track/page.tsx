"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Navigation,
  RefreshCw,
  Search,
  TrainFront,
  Gauge,
  Clock,
  MapPin,
  Loader2,
} from "lucide-react";

interface LiveStop {
  code: string;
  name: string;
  distanceKm: number;
  platform: string;
  scheduledTime: string;
  estimatedTime: string;
  status: "DEPARTED" | "CURRENT" | "UPCOMING";
}

interface LiveTracking {
  trainNumber: string;
  name: string;
  sourceStation: string;
  destStation: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  delayMinutes: number;
  speedKmph: number;
  progressPercent: number;
  currentSegmentLabel: string;
  nextStationName: string;
  nextStationEta: string;
  totalDistanceKm: number;
  coveredDistanceKm: number;
  stops: LiveStop[];
  updatedAt: string;
}

interface TrainChip {
  id: string;
  trainNumber: string;
  name: string;
  sourceStation: string;
  destStation: string;
}

function TrackTrainContent() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get("train") || "12951";

  const [query, setQuery] = useState(initialQ);
  const [tracking, setTracking] = useState<LiveTracking | null>(null);
  const [allTrains, setAllTrains] = useState<TrainChip[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadTracking = useCallback(async (q: string, silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const res = await fetch(
        `/api/trains/track?q=${encodeURIComponent(q)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        setTracking(data.tracking);
        setAllTrains(data.allTrains || []);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadTracking(initialQ);
  }, [initialQ, loadTracking]);

  useEffect(() => {
    if (!tracking) return;
    const timer = setInterval(() => {
      loadTracking(tracking.trainNumber, true);
    }, 10000);
    return () => clearInterval(timer);
  }, [tracking, loadTracking]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadTracking(query);
  };

  return (
    <div className="space-y-6 pb-12">
      <div>
        <h1 className="text-3xl font-semibold heading-tight">
          Where Is My Train
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Live station-by-station running status, platform predictions, and ETA.
        </p>
      </div>

      {/* Search & Quick Train Pills */}
      <div className="liquid-glass-elevated rounded-3xl p-4 sm:p-5 space-y-4">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter train number or name (e.g. 12951, Vande Bharat)"
              className="glass-input w-full rounded-2xl pl-10 pr-4 py-2.5 text-sm"
            />
          </div>
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="submit"
            className="px-5 py-2.5 rounded-2xl btn-primary text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
          >
            <Navigation className="w-4 h-4" />
            Track Train
          </motion.button>
        </form>

        {allTrains.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              Active trains:
            </span>
            {allTrains.map((t) => {
              const active = tracking?.trainNumber === t.trainNumber;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setQuery(t.trainNumber);
                    loadTracking(t.trainNumber);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? "btn-primary"
                      : "liquid-glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span className="font-mono">#{t.trainNumber}</span> · {t.name.split(" ")[0]}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {loading || !tracking ? (
        <div className="liquid-glass rounded-3xl p-12 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-blue)]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Live Telemetry Summary */}
          <div className="lg:col-span-5 space-y-4">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="liquid-glass-elevated rounded-3xl p-5 sm:p-6 space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono px-2.5 py-0.5 rounded-full bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] text-xs font-semibold">
                      #{tracking.trainNumber}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        tracking.delayMinutes === 0
                          ? "bg-emerald-500/15 text-emerald-700"
                          : "bg-amber-500/15 text-amber-700"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                          tracking.delayMinutes === 0
                            ? "bg-emerald-500"
                            : "bg-amber-500"
                        }`}
                      />
                      {tracking.delayMinutes === 0
                        ? "Right On Time"
                        : `Delayed ${tracking.delayMinutes} min`}
                    </span>
                  </div>
                  <h2 className="text-xl font-semibold heading-tight mt-2">
                    {tracking.name}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {tracking.sourceStation} → {tracking.destStation}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => loadTracking(tracking.trainNumber, true)}
                  className="w-9 h-9 rounded-full liquid-glass-pill flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--accent-blue)] cursor-pointer"
                  title="Refresh live status"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
                  />
                </button>
              </div>

              {/* Current Segment Banner */}
              <div className="liquid-glass-pill rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-blue)]">
                  <TrainFront className="w-4 h-4" />
                  {tracking.currentSegmentLabel}
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200/70 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${tracking.progressPercent}%` }}
                    transition={{ type: "spring", stiffness: 220, damping: 26 }}
                    className="h-full rounded-full bg-[var(--accent-blue)]"
                  />
                </div>
                <div className="flex justify-between text-[11px] text-[var(--text-muted)] tabular-nums">
                  <span>{tracking.coveredDistanceKm} km covered</span>
                  <span>{tracking.progressPercent}% complete</span>
                  <span>{tracking.totalDistanceKm} km total</span>
                </div>
              </div>

              {/* Telemetry Grid */}
              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="liquid-glass-pill rounded-2xl p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                    <Gauge className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                    Current Speed
                  </div>
                  <div className="text-lg font-bold mt-1">
                    {tracking.speedKmph} km/h
                  </div>
                </div>
                <div className="liquid-glass-pill rounded-2xl p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                    <Clock className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                    Next Stop ETA
                  </div>
                  <div className="text-lg font-bold mt-1">
                    {tracking.nextStationEta}
                  </div>
                  <div className="text-[10px] text-[var(--text-secondary)] truncate">
                    {tracking.nextStationName}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Vertical Station-by-Station Route Timeline */}
          <div className="lg:col-span-7 liquid-glass rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold heading-tight flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[var(--accent-blue)]" />
                Live Route Timeline
              </h3>
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                Auto-refreshes every 10s
              </span>
            </div>

            <div className="relative space-y-3">
              {tracking.stops.map((stop, idx) => {
                const isCurrent = stop.status === "CURRENT";
                const isDeparted = stop.status === "DEPARTED";
                const isLast = idx === tracking.stops.length - 1;

                return (
                  <motion.div
                    key={stop.code}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.04 }}
                    className="flex items-stretch gap-3"
                  >
                    {/* Dedicated Left Track Gutter (never overlaps card content) */}
                    <div className="relative w-8 shrink-0 flex flex-col items-center">
                      {/* Top connector line */}
                      {idx > 0 && (
                        <div
                          className={`w-0.5 flex-1 ${
                            isDeparted || isCurrent
                              ? "bg-[var(--accent-blue)]"
                              : "bg-slate-300/70"
                          }`}
                        />
                      )}
                      {idx === 0 && <div className="flex-1" />}

                      {/* Station Node */}
                      <div className="relative z-10 my-1 flex items-center justify-center">
                        {isCurrent ? (
                          <div className="relative flex items-center justify-center">
                            <span className="w-7 h-7 rounded-full bg-[var(--accent-blue)]/25 animate-ping absolute" />
                            <span className="w-7 h-7 rounded-full btn-primary flex items-center justify-center shadow-md">
                              <TrainFront className="w-3.5 h-3.5 text-white" />
                            </span>
                          </div>
                        ) : isDeparted ? (
                          <span className="w-3.5 h-3.5 rounded-full bg-[var(--accent-blue)] border-2 border-white shadow-sm" />
                        ) : (
                          <span className="w-3.5 h-3.5 rounded-full bg-white border-2 border-slate-400 shadow-sm" />
                        )}
                      </div>

                      {/* Bottom connector line */}
                      {!isLast ? (
                        <div
                          className={`w-0.5 flex-1 ${
                            isDeparted ? "bg-[var(--accent-blue)]" : "bg-slate-300/70"
                          }`}
                        />
                      ) : (
                        <div className="flex-1" />
                      )}
                    </div>

                    {/* Station Card */}
                    <div
                      className={`flex-1 liquid-glass-pill rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 transition-all ${
                        isCurrent
                          ? "ring-2 ring-[var(--accent-blue)]/45 bg-white/85 shadow-md"
                          : isDeparted
                          ? "opacity-75"
                          : ""
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] shrink-0">
                          {stop.code}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate flex items-center gap-2">
                            {stop.name}
                            {isCurrent && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700">
                                Live Here
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                            <span>{stop.distanceKm} km</span>
                            <span>·</span>
                            <span className="px-1.5 py-0.5 rounded-md bg-slate-200/70 text-[10px] font-semibold text-[var(--text-secondary)]">
                              {stop.platform}
                            </span>
                            <span>·</span>
                            <span>
                              {idx === 0
                                ? "Origin"
                                : isLast
                                ? "Destination"
                                : "2 min halt"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right tabular-nums shrink-0">
                        <div className="text-sm font-bold">
                          {stop.estimatedTime}
                        </div>
                        {stop.estimatedTime !== stop.scheduledTime ? (
                          <div className="text-[10px] text-amber-600 line-through">
                            {stop.scheduledTime}
                          </div>
                        ) : (
                          <div className="text-[10px] text-emerald-600 font-semibold">
                            {isDeparted ? "Departed" : "On Time"}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense
      fallback={
        <div className="liquid-glass rounded-3xl p-12 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-blue)]" />
        </div>
      }
    >
      <TrackTrainContent />
    </Suspense>
  );
}
