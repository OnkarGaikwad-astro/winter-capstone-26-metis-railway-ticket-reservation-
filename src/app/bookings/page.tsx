"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Ticket, Loader2, XCircle, ArrowRight, AlertTriangle } from "lucide-react";
import { useApp } from "@/components/ThemeProvider";
import { formatInr, travelClassToLabel } from "@/lib/booking-helpers";

interface BookingItem {
  id: string;
  pnr: string;
  journeyDate: string;
  status: "HOLDING" | "CONFIRMED" | "CANCELLED" | "EXPIRED" | "FAILED";
  totalAmount: number;
  createdAt: string;
  train: {
    id: string;
    trainNumber: string;
    name: string;
    sourceStation: string;
    destStation: string;
    departureTime: string;
    arrivalTime: string;
  };
  bookingSeats: {
    id: string;
    passengerName: string;
    seatInventory: {
      seatNumber: number;
      coach: {
        coachCode: string;
        travelClass: string;
      };
    };
  }[];
  payments?: {
    id: string;
    status: "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED";
    method: string;
    amount: number;
  }[];
}

type FilterTab = "UPCOMING" | "COMPLETED" | "CANCELLED";

export default function BookingsPage() {
  const router = useRouter();
  const { user, authLoading, openAuthModal } = useApp();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<FilterTab>("UPCOMING");
  const [cancelTarget, setCancelTarget] = useState<BookingItem | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/bookings/my", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setBookings(data.bookings || []);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading) {
      loadBookings();
    }
  }, [authLoading, loadBookings]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/bookings/${cancelTarget.id}/cancel`, {
        method: "POST",
      });
      if (res.ok) {
        setCancelTarget(null);
        await loadBookings();
      }
    } finally {
      setCancelling(false);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-lg mx-auto liquid-glass rounded-3xl p-8 text-center space-y-4">
        <Ticket className="w-10 h-10 text-[#0071E3] mx-auto" />
        <h1 className="text-xl font-semibold heading-tight">Sign in to view your passes</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Access your active seat holds, confirmed PNR boarding passes, and instant cancellations.
        </p>
        <button
          onClick={openAuthModal}
          className="px-5 py-2.5 rounded-full bg-[#0071E3] text-white text-xs font-medium cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const filtered = bookings.filter((b) => {
    if (tab === "CANCELLED") {
      return b.status === "CANCELLED" || b.status === "EXPIRED" || b.status === "FAILED";
    }
    if (tab === "COMPLETED") {
      return b.status === "CONFIRMED" && b.journeyDate < today;
    }
    return (b.status === "CONFIRMED" && b.journeyDate >= today) || b.status === "HOLDING";
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold heading-tight">My Bookings</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Manage your boarding passes and active reservations.
          </p>
        </div>

        {/* Segmented Control */}
        <div className="flex p-1 rounded-full liquid-glass-pill self-start">
          {(["UPCOMING", "COMPLETED", "CANCELLED"] as FilterTab[]).map((item) => (
            <button
              key={item}
              onClick={() => setTab(item)}
              className="relative px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer"
            >
              {tab === item && (
                <motion.span
                  layoutId="bookings-filter"
                  transition={{ type: "spring", stiffness: 340, damping: 28 }}
                  className="absolute inset-0 rounded-full btn-primary"
                />
              )}
              <span
                className={`relative z-10 capitalize transition-colors ${
                  tab === item ? "text-white" : "text-[var(--text-secondary)]"
                }`}
              >
                {item.toLowerCase()}
              </span>
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="liquid-glass rounded-3xl p-10 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#0071E3]" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="liquid-glass rounded-3xl p-10 text-center space-y-3">
          <Ticket className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
          <p className="text-sm font-medium">No {tab.toLowerCase()} bookings</p>
          <Link
            href="/"
            className="inline-block px-4 py-2 rounded-full bg-[#0071E3] text-white text-xs font-medium"
          >
            Search Trains
          </Link>
        </div>
      ) : (
        <motion.div layout className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <AnimatePresence mode="popLayout">
            {filtered.map((b) => (
              <motion.div
                layout
                key={b.id}
                onClick={() => router.push(`/checkout/${b.id}`)}
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                whileHover={{ y: -3, scale: 1.01 }}
                transition={{ type: "spring", stiffness: 320, damping: 26 }}
                className="liquid-glass liquid-glass-interactive rounded-3xl p-5 space-y-4 flex flex-col justify-between cursor-pointer"
              >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tabular-nums tracking-wider px-2.5 py-1 rounded-full liquid-glass-pill">
                    PNR {b.pnr}
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                      b.status === "CONFIRMED"
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : b.status === "HOLDING"
                        ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                        : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {b.status}
                  </span>
                </div>

                <div>
                  <div className="text-xs text-[#0071E3] font-medium tabular-nums">
                    #{b.train.trainNumber} · {b.journeyDate}
                  </div>
                  <h3 className="text-base font-semibold heading-tight">
                    {b.train.name}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                    {b.train.sourceStation} ({b.train.departureTime}) →{" "}
                    {b.train.destStation} ({b.train.arrivalTime})
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {b.bookingSeats.map((bs) => (
                    <span
                      key={bs.id}
                      className="px-2.5 py-1 rounded-xl liquid-glass-pill text-[11px] tabular-nums"
                    >
                      {bs.seatInventory.coach.coachCode} (
                      {travelClassToLabel(bs.seatInventory.coach.travelClass)}) #
                      {bs.seatInventory.seatNumber}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--glass-border)] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold tabular-nums">
                    {formatInr(b.totalAmount)}
                  </span>
                  {b.payments?.some((p) => p.status === "REFUNDED") && (
                    <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[10px] font-semibold">
                      REFUNDED
                    </span>
                  )}
                </div>
                <div
                  className="flex items-center gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Link
                    href={`/track?train=${b.train.trainNumber}`}
                    className="px-3 py-1.5 rounded-full liquid-glass-pill text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-blue)]"
                  >
                    Track Live
                  </Link>
                  {b.status === "CONFIRMED" && (
                    <Link
                      href={`/checkout/${b.id}`}
                      className="px-3.5 py-1.5 rounded-full btn-primary text-xs font-medium inline-flex items-center gap-1"
                    >
                      View Ticket
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                  {b.status === "HOLDING" && (
                    <Link
                      href={`/checkout/${b.id}`}
                      className="px-3.5 py-1.5 rounded-full bg-[#0071E3] text-white text-xs font-medium inline-flex items-center gap-1"
                    >
                      Complete Payment
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                  {(b.status === "CONFIRMED" || b.status === "HOLDING") && (
                    <button
                      onClick={() => setCancelTarget(b)}
                      className="px-3 py-1.5 rounded-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Cancellation Confirmation Modal */}
      <AnimatePresence>
        {cancelTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-md"
            onClick={() => setCancelTarget(null)}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="liquid-glass-elevated max-w-sm w-full rounded-3xl p-6 space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-600 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold heading-tight">
                    Cancel PNR {cancelTarget.pnr}?
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Seats will be released immediately & payment refunded.
                  </p>
                </div>
              </div>

              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => setCancelTarget(null)}
                  className="px-4 py-2 rounded-2xl liquid-glass-pill text-xs font-medium cursor-pointer"
                >
                  Keep Ticket
                </button>
                <button
                  disabled={cancelling}
                  onClick={handleConfirmCancel}
                  className="px-4 py-2 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {cancelling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Confirm Cancellation
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
