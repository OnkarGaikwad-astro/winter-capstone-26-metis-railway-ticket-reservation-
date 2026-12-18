"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeftRight,
  Calendar,
  MapPin,
  Search,
  Clock,
  ChevronRight,
  TrainFront,
  Wifi,
  Utensils,
  Zap,
} from "lucide-react";
import {
  POPULAR_STATIONS,
  QUICK_ROUTES,
  getTodayIsoDate,
  getUpcomingDates,
  getStationCode,
} from "@/lib/stations";
import { formatDuration, formatInr } from "@/lib/booking-helpers";

interface TrainClassSummary {
  travelClass: string;
  baseFare: number;
  totalSeats: number;
  availableSeats: number;
  coaches: number;
}

interface TrainSearchItem {
  id: string;
  trainNumber: string;
  name: string;
  sourceStation: string;
  destStation: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  journeyDate: string;
  classes: TrainClassSummary[];
  totalAvailable: number;
}

const CLASS_OPTIONS = ["ALL", "1A", "2A", "3A", "SL", "CC"] as const;
type SortMode = "DEPARTURE" | "FASTEST" | "FARE";

function formatDateChip(iso: string, index: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const day = index === 0 ? "Today" : dt.toLocaleDateString("en-IN", { weekday: "short" });
  const label = dt.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return { day, label };
}

export default function HomePage() {
  const upcomingDates = useMemo(() => getUpcomingDates(7), []);
  const [source, setSource] = useState("");
  const [destination, setDestination] = useState("");
  const [date, setDate] = useState(getTodayIsoDate());
  const [travelClass, setTravelClass] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<SortMode>("DEPARTURE");
  const [trains, setTrains] = useState<TrainSearchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [swapRotation, setSwapRotation] = useState(0);

  const searchTrains = useCallback(
    async (s = source, d = destination, dt = date, tc = travelClass) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (s) params.set("source", s);
        if (d) params.set("destination", d);
        if (dt) params.set("date", dt);
        if (tc && tc !== "ALL") params.set("class", tc);

        const res = await fetch(`/api/trains/search?${params.toString()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          setTrains(data.trains || []);
        }
      } finally {
        setLoading(false);
      }
    },
    [source, destination, date, travelClass]
  );

  useEffect(() => {
    searchTrains("", "", date, "ALL");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSwap = () => {
    setSwapRotation((r) => r + 180);
    setSource(destination);
    setDestination(source);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    searchTrains(source, destination, date, travelClass);
  };

  const handleQuickRoute = (src: string, dst: string) => {
    setSource(src);
    setDestination(dst);
    searchTrains(src, dst, date, travelClass);
  };

  const handleDateSelect = (newDate: string) => {
    setDate(newDate);
    searchTrains(source, destination, newDate, travelClass);
  };

  const sortedTrains = useMemo(() => {
    const copy = [...trains];
    if (sortBy === "FASTEST") {
      copy.sort((a, b) => a.durationMinutes - b.durationMinutes);
    } else if (sortBy === "FARE") {
      const minFare = (t: TrainSearchItem) =>
        Math.min(...t.classes.map((c) => c.baseFare));
      copy.sort((a, b) => minFare(a) - minFare(b));
    } else {
      copy.sort((a, b) => a.departureTime.localeCompare(b.departureTime));
    }
    return copy;
  }, [trains, sortBy]);

  return (
    <div className="space-y-7 pb-10">
      {/* Hero Header */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 28, mass: 0.9 }}
        className="text-left max-w-3xl pt-2"
      >
        <h1 className="text-3xl sm:text-4xl font-semibold heading-tight text-[var(--text-primary)]">
          Book Train Tickets
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1.5">
          Check live berth availability, lock seats for 5 minutes, and get your PNR pass instantly.
        </p>
      </motion.section>

      {/* Floating Liquid Glass Search Capsule */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          type: "spring",
          stiffness: 320,
          damping: 28,
          mass: 0.9,
          delay: 0.05,
        }}
        className="liquid-glass-elevated rounded-[28px] p-4 sm:p-6"
      >
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-3">
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5 pl-1">
              From Station
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                list="velorail-stations"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="All Origins"
                className="glass-input w-full rounded-2xl pl-10 pr-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="md:col-span-1 flex justify-center pb-0.5">
            <motion.button
              type="button"
              onClick={handleSwap}
              animate={{ rotate: swapRotation }}
              transition={{ type: "spring", stiffness: 320, damping: 24 }}
              whileTap={{ scale: 0.9 }}
              title="Swap stations"
              className="w-10 h-10 rounded-full liquid-glass-pill flex items-center justify-center text-[var(--text-secondary)] hover:text-[#0071E3] cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </motion.button>
          </div>

          <div className="md:col-span-3">
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5 pl-1">
              To Station
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-[#0071E3] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                list="velorail-stations"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="All Destinations"
                className="glass-input w-full rounded-2xl pl-10 pr-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5 pl-1">
              Journey Date
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={date}
                onChange={(e) => handleDateSelect(e.target.value)}
                className="glass-input w-full rounded-2xl pl-10 pr-3 py-2.5 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="md:col-span-1">
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5 pl-1">
              Class
            </label>
            <select
              value={travelClass}
              onChange={(e) => {
                setTravelClass(e.target.value);
                searchTrains(source, destination, date, e.target.value);
              }}
              className="glass-input w-full rounded-2xl px-2.5 py-2.5 text-sm cursor-pointer"
            >
              {CLASS_OPTIONS.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <motion.button
              whileTap={{ scale: 0.97 }}
              type="submit"
              className="w-full py-2.5 px-4 rounded-2xl btn-primary text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <Search className="w-4 h-4" />
              Search
            </motion.button>
          </div>
        </form>

        <datalist id="velorail-stations">
          {POPULAR_STATIONS.map((s) => (
            <option key={s.code} value={s.name}>
              {s.code} — {s.city}
            </option>
          ))}
        </datalist>

        {/* Quick Route Chips */}
        <div className="mt-4 pt-4 border-t border-[var(--glass-border)] flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">
            Popular corridors:
          </span>
          {QUICK_ROUTES.map((route) => (
            <button
              key={route.label}
              type="button"
              onClick={() => handleQuickRoute(route.source, route.destination)}
              className="px-3 py-1 rounded-full liquid-glass-pill text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/75 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              {route.label}
            </button>
          ))}
          {(source || destination) && (
            <button
              type="button"
              onClick={() => handleQuickRoute("", "")}
              className="px-3 py-1 rounded-full text-xs text-[#0071E3] hover:underline cursor-pointer"
            >
              Show all routes
            </button>
          )}
        </div>
      </motion.section>

      {/* 7-Day Date Strip + Sort Controls */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {upcomingDates.map((d, idx) => {
            const active = date === d;
            const { day, label } = formatDateChip(d, idx);
            return (
              <button
                key={d}
                type="button"
                onClick={() => handleDateSelect(d)}
                className="relative px-3.5 py-2 rounded-2xl text-center min-w-[74px] cursor-pointer transition-colors"
              >
                {active && (
                  <motion.span
                    layoutId="date-strip-pill"
                    transition={{ type: "spring", stiffness: 320, damping: 28 }}
                    className="absolute inset-0 rounded-2xl bg-white/85 dark:bg-white/15 shadow-sm border border-[var(--glass-border)]"
                  />
                )}
                <div className="relative z-10">
                  <div
                    className={`text-[10px] font-medium uppercase tracking-wider ${
                      active ? "text-[#0071E3]" : "text-[var(--text-muted)]"
                    }`}
                  >
                    {day}
                  </div>
                  <div className="text-xs font-semibold tabular-nums mt-0.5">
                    {label}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-full liquid-glass-pill self-start md:self-auto">
          {(
            [
              { id: "DEPARTURE", label: "Earliest" },
              { id: "FASTEST", label: "Fastest" },
              { id: "FARE", label: "Lowest Fare" },
            ] as { id: SortMode; label: string }[]
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSortBy(s.id)}
              className="relative px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer"
            >
              {sortBy === s.id && (
                <motion.span
                  layoutId="sort-pill"
                  transition={{ type: "spring", stiffness: 320, damping: 28 }}
                  className="absolute inset-0 rounded-full bg-white/85 dark:bg-white/15 shadow-sm"
                />
              )}
              <span className="relative z-10">{s.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Train Results */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-lg font-semibold heading-tight">
            Available Trains
            <span className="ml-2 text-xs font-normal text-[var(--text-muted)] tabular-nums">
              {sortedTrains.length} {sortedTrains.length === 1 ? "route" : "routes"} · {date}
            </span>
          </h2>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="liquid-glass rounded-3xl p-6 h-36 animate-pulse"
              />
            ))}
          </div>
        ) : sortedTrains.length === 0 ? (
          <div className="liquid-glass rounded-3xl p-10 text-center">
            <TrainFront className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-3" />
            <p className="text-sm font-medium">No trains found for this route/date</p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Try clearing the station filter or picking one of the upcoming 7 days.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {sortedTrains.map((train, index) => {
              const srcCode = getStationCode(train.sourceStation);
              const dstCode = getStationCode(train.destStation);
              const isPremium =
                train.name.includes("Rajdhani") || train.name.includes("Vande");

              return (
                <motion.div
                  key={train.id}
                  initial={{ opacity: 0, y: 14, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  whileHover={{ y: -3, scale: 1.006 }}
                  transition={{
                    type: "spring",
                    stiffness: 320,
                    damping: 26,
                    delay: index * 0.04,
                  }}
                  className="liquid-glass liquid-glass-interactive rounded-3xl p-5 sm:p-6"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    {/* Train Header & Timeline Arc */}
                    <div className="flex-1 space-y-4">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#0071E3]/12 text-[#0071E3] text-xs font-semibold tabular-nums">
                            #{train.trainNumber}
                          </span>
                          <h3 className="text-base sm:text-lg font-semibold heading-tight">
                            {train.name}
                          </h3>
                          {isPremium && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                              <Zap className="w-2.5 h-2.5" />
                              High-Speed
                            </span>
                          )}
                        </div>

                        <div className="hidden sm:flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <Wifi className="w-3 h-3" /> Wi-Fi
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <Utensils className="w-3 h-3" /> Pantry
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 sm:gap-6">
                        <div>
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-xl sm:text-2xl font-semibold tabular-nums">
                              {train.departureTime}
                            </span>
                            <span className="text-xs font-bold text-[#0071E3]">
                              {srcCode}
                            </span>
                          </div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {train.sourceStation}
                          </div>
                        </div>

                        {/* Timeline Arc */}
                        <div className="flex-1 flex flex-col items-center min-w-[110px]">
                          <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] tabular-nums mb-1.5">
                            <Clock className="w-3 h-3" />
                            {formatDuration(train.durationMinutes)}
                          </div>
                          <div className="w-full flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-[#0071E3]" />
                            <div className="flex-1 border-t-2 border-dashed border-[#0071E3]/40 relative">
                              <motion.div
                                animate={{ x: ["-42%", "42%", "-42%"] }}
                                transition={{
                                  duration: 5.5,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                }}
                                className="absolute left-1/2 -top-2.5"
                              >
                                <TrainFront className="w-4 h-4 text-[#0071E3] bg-white/85 dark:bg-slate-900/80 rounded-full p-0.5 shadow-sm" />
                              </motion.div>
                            </div>
                            <span className="w-2 h-2 rounded-full border-2 border-[#0071E3]" />
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="flex items-baseline justify-end gap-1.5">
                            <span className="text-xs font-bold text-[#0071E3]">
                              {dstCode}
                            </span>
                            <span className="text-xl sm:text-2xl font-semibold tabular-nums">
                              {train.arrivalTime}
                            </span>
                          </div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {train.destStation}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Class Availability Badges + CTA */}
                    <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3">
                      <div className="flex flex-wrap gap-2">
                        {train.classes.map((cls) => (
                          <Link
                            key={cls.travelClass}
                            href={`/trains/${train.id}?date=${train.journeyDate}`}
                            className="liquid-glass-pill rounded-2xl px-3 py-2 text-left hover:bg-white/80 dark:hover:bg-white/10 transition-colors min-w-[96px]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold">
                                {cls.travelClass}
                              </span>
                              <span className="text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                                {formatInr(cls.baseFare)}
                              </span>
                            </div>
                            <div
                              className={`text-[11px] mt-0.5 tabular-nums font-medium ${
                                cls.availableSeats > 10
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : cls.availableSeats > 0
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-rose-600 dark:text-rose-400"
                              }`}
                            >
                              {cls.availableSeats > 0
                                ? `AVL ${cls.availableSeats}`
                                : "SOLD OUT"}
                            </div>
                          </Link>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          href={`/track?train=${train.trainNumber}`}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-2xl liquid-glass-pill text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-blue)] transition-colors"
                        >
                          Track Live
                        </Link>
                        <Link
                          href={`/trains/${train.id}?date=${train.journeyDate}`}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl btn-primary text-xs font-medium"
                        >
                          Select Seats
                          <ChevronRight className="w-4 h-4" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
