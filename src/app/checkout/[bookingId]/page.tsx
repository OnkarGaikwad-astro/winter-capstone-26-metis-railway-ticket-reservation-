"use client";

import React, { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Landmark,
  Loader2,
  AlertTriangle,
  Smartphone,
  Ticket,
  ShieldCheck,
  Printer,
  QrCode,
  Share2,
  Check,
  Users,
} from "lucide-react";
import { formatInr, travelClassToLabel } from "@/lib/booking-helpers";
import { getBerthInfo, getStationCode } from "@/lib/stations";
import { VeloRailLogo } from "@/components/VeloRailLogo";

interface BookingSeatItem {
  id: string;
  seatInventoryId: string;
  passengerName: string;
  passengerAge: number;
  passengerGender: "MALE" | "FEMALE" | "OTHER";
  seatInventory: {
    seatNumber: number;
    coach: {
      coachCode: string;
      travelClass: string;
      baseFare: number;
    };
  };
}

interface BookingDetail {
  id: string;
  pnr: string;
  journeyDate: string;
  status: "HOLDING" | "CONFIRMED" | "CANCELLED" | "EXPIRED" | "FAILED";
  totalAmount: number;
  train: {
    id: string;
    trainNumber: string;
    name: string;
    sourceStation: string;
    destStation: string;
    departureTime: string;
    arrivalTime: string;
  };
  bookingSeats: BookingSeatItem[];
}

export default function CheckoutPage({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  const { bookingId } = use(params);
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(300);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [method, setMethod] = useState<"UPI" | "CARD" | "NETBANKING">("UPI");
  const [upiId, setUpiId] = useState("onkar@okicici");
  const [bankName, setBankName] = useState("HDFC Bank");
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [savedPassengers, setSavedPassengers] = useState<
    { id: string; name: string; age: number; gender: "MALE" | "FEMALE" | "OTHER" }[]
  >([]);
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    typeof crypto !== "undefined" ? crypto.randomUUID() : `idem-${Date.now()}`
  );

  const [passengers, setPassengers] = useState<
    {
      seatInventoryId: string;
      passengerName: string;
      passengerAge: number;
      passengerGender: "MALE" | "FEMALE" | "OTHER";
    }[]
  >([]);

  const fetchBooking = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/bookings/${bookingId}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load booking");
        return;
      }
      setBooking(data.booking);
      setHoldExpiresAt(data.holdExpiresAt);
      setPassengers(
        data.booking.bookingSeats.map((bs: BookingSeatItem) => ({
          seatInventoryId: bs.seatInventoryId,
          passengerName: bs.passengerName,
          passengerAge: bs.passengerAge,
          passengerGender: bs.passengerGender,
        }))
      );
    } catch {
      setError("Network error loading checkout");
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    fetchBooking();
    try {
      const paxRaw = localStorage.getItem("velorail-saved-passengers");
      if (paxRaw) setSavedPassengers(JSON.parse(paxRaw));
      const prefRaw = localStorage.getItem("velorail-preferences");
      if (prefRaw) {
        const pref = JSON.parse(prefRaw);
        if (pref.defaultPayment) setMethod(pref.defaultPayment);
        if (pref.savedUpi) setUpiId(pref.savedUpi);
      }
    } catch {
      // Ignore storage errors
    }
  }, [fetchBooking]);

  useEffect(() => {
    if (!holdExpiresAt || booking?.status !== "HOLDING") return;

    const updateTimer = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(holdExpiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [holdExpiresAt, booking?.status]);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/bookings/${booking.id}/confirm`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          method,
          simulateFailure,
          passengers,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Payment failed");
        if (res.status === 402) {
          setIdempotencyKey(crypto.randomUUID());
        }
        if (res.status === 410) {
          await fetchBooking();
        }
        return;
      }

      setBooking(data.booking);
    } catch {
      setError("Network error confirming booking");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto liquid-glass rounded-3xl p-10 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0071E3]" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="max-w-xl mx-auto liquid-glass rounded-3xl p-8 text-center space-y-3">
        <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto" />
        <h1 className="text-lg font-semibold">{error || "Booking not found"}</h1>
        <Link
          href="/"
          className="inline-block px-4 py-2 rounded-full bg-[#0071E3] text-white text-xs font-medium"
        >
          Return Home
        </Link>
      </div>
    );
  }

  // Confirmed Apple Wallet-style Boarding Pass
  if (booking.status === "CONFIRMED") {
    const srcCode = getStationCode(booking.train.sourceStation);
    const dstCode = getStationCode(booking.train.destStation);

    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        className="max-w-2xl mx-auto space-y-6"
      >
        <div className="liquid-glass-elevated rounded-[32px] overflow-hidden">
          <div className="bg-[#0369A1] text-white px-6 py-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <VeloRailLogo className="w-9 h-9 ring-1 ring-white/30 rounded-xl" />
              <div>
                <h1 className="text-base font-semibold heading-tight">
                  Boarding Pass Confirmed
                </h1>
                <p className="text-xs text-white/80">
                  VeloRail Electronic Reservation Slip
                </p>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-widest text-white/75">
                PNR Number
              </div>
              <div className="text-lg font-bold tabular-nums tracking-wider">
                {booking.pnr}
              </div>
            </div>
          </div>

          <div className="p-6 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-[#0071E3] tabular-nums">
                  #{booking.train.trainNumber} · {booking.journeyDate}
                </div>
                <div className="text-lg font-semibold heading-tight">
                  {booking.train.name}
                </div>
              </div>
              <div className="text-right tabular-nums">
                <div className="text-xs text-[var(--text-muted)]">Total Paid</div>
                <div className="text-xl font-bold">{formatInr(booking.totalAmount)}</div>
              </div>
            </div>

            <div className="liquid-glass-pill rounded-2xl p-4 flex items-center justify-between tabular-nums">
              <div>
                <div className="text-xs font-bold text-[#0071E3]">{srcCode}</div>
                <div className="text-xl font-semibold">{booking.train.departureTime}</div>
                <div className="text-xs text-[var(--text-secondary)]">
                  {booking.train.sourceStation}
                </div>
              </div>
              <div className="border-t-2 border-dashed border-[#0071E3]/40 flex-1 mx-4" />
              <div className="text-right">
                <div className="text-xs font-bold text-[#0071E3]">{dstCode}</div>
                <div className="text-xl font-semibold">{booking.train.arrivalTime}</div>
                <div className="text-xs text-[var(--text-secondary)]">
                  {booking.train.destStation}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-[var(--text-secondary)]">
                Confirmed Passengers & Berths
              </div>
              {booking.bookingSeats.map((bs) => {
                const cls = travelClassToLabel(bs.seatInventory.coach.travelClass);
                const berth = getBerthInfo(cls, bs.seatInventory.seatNumber);
                return (
                  <div
                    key={bs.id}
                    className="liquid-glass-pill rounded-2xl px-4 py-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-semibold">{bs.passengerName}</span>
                      <span className="text-[var(--text-muted)] ml-2 tabular-nums">
                        {bs.passengerAge} yrs · {bs.passengerGender}
                      </span>
                    </div>
                    <div className="font-semibold tabular-nums text-[#0071E3]">
                      {bs.seatInventory.coach.coachCode} ({cls}) · #
                      {bs.seatInventory.seatNumber} {berth.short}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Perforated Ticket Divider */}
            <div className="border-t-2 border-dashed border-[var(--glass-border)] pt-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl liquid-glass-pill flex items-center justify-center text-[var(--text-primary)]">
                  <QrCode className="w-7 h-7" />
                </div>
                <div>
                  <div className="text-xs font-semibold tabular-nums">
                    E-Ticket Verified · {booking.pnr}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Present valid photo ID alongside this pass during TTE inspection.
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={async () => {
                    const shareText = `VeloRail E-Ticket · PNR ${booking.pnr}\n#${booking.train.trainNumber} ${booking.train.name}\n${booking.train.sourceStation} (${booking.train.departureTime}) → ${booking.train.destStation} (${booking.train.arrivalTime}) on ${booking.journeyDate}`;
                    const shareUrl = window.location.href;
                    if (navigator.share) {
                      try {
                        await navigator.share({
                          title: `VeloRail Ticket · PNR ${booking.pnr}`,
                          text: shareText,
                          url: shareUrl,
                        });
                        return;
                      } catch {
                        // Fall back to clipboard copy
                      }
                    }
                    await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
                    setCopiedShare(true);
                    setTimeout(() => setCopiedShare(false), 2200);
                  }}
                  className="px-3 py-2 rounded-xl liquid-glass-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-white/80"
                >
                  {copiedShare ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      Share
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-2 rounded-xl btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Save PDF
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1 print:hidden">
              <Link
                href="/bookings"
                className="flex-1 py-2.5 px-4 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-medium text-center flex items-center justify-center gap-1.5"
              >
                <Ticket className="w-4 h-4" />
                View My Bookings
              </Link>
              <Link
                href="/"
                className="py-2.5 px-4 rounded-2xl liquid-glass-pill text-xs font-medium text-center"
              >
                Book Another Trip
              </Link>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  // Expired or Cancelled state
  if (booking.status === "EXPIRED" || booking.status === "CANCELLED") {
    return (
      <div className="max-w-xl mx-auto liquid-glass rounded-3xl p-8 text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
        <h1 className="text-xl font-semibold heading-tight">
          {booking.status === "EXPIRED" ? "Seat Hold Expired" : "Booking Cancelled"}
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Your temporary seat lock has been released back to live inventory so
          other passengers can book those seats.
        </p>
        <Link
          href={`/trains/${booking.train.id}?date=${booking.journeyDate}`}
          className="inline-block px-5 py-2.5 rounded-2xl bg-[#0071E3] text-white text-xs font-medium"
        >
          Select Seats Again
        </Link>
      </div>
    );
  }

  // Active Hold Checkout
  const totalHoldSeconds = 300;
  const progress = Math.min(1, Math.max(0, secondsLeft / totalHoldSeconds));
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link
        href={`/trains/${booking.train.id}?date=${booking.journeyDate}`}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] liquid-glass-pill px-3.5 py-2 rounded-full"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Modify Seats
      </Link>

      {/* Hold Countdown Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 26 }}
        className="liquid-glass-elevated liquid-glass-interactive rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4"
      >
        <div className="flex items-center gap-4">
          <div className="relative w-20 h-20 flex items-center justify-center">
            <motion.div
              animate={{ scale: [1, 1.08, 1], opacity: [0.35, 0.15, 0.35] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
              className="absolute inset-0 rounded-full bg-[#2563eb]/20 blur-sm"
            />
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
              <circle
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                className="text-slate-300/40 dark:text-white/10"
              />
              <motion.circle
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                stroke={secondsLeft < 60 ? "#ef4444" : "#0071E3"}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                transition={{ duration: 0.4 }}
              />
            </svg>
            <span className="absolute text-sm font-bold tabular-nums">
              {mins}:{secs.toString().padStart(2, "0")}
            </span>
          </div>

          <div>
            <div className="text-xs font-medium text-[#0071E3] tabular-nums">
              PNR {booking.pnr} · Hold Active
            </div>
            <h1 className="text-lg font-semibold heading-tight">
              {booking.train.name} (#{booking.train.trainNumber})
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              {booking.train.sourceStation} → {booking.train.destStation} ·{" "}
              {booking.journeyDate}
            </p>
          </div>
        </div>

        <div className="text-center sm:text-right tabular-nums">
          <div className="text-xs text-[var(--text-muted)]">Amount Due</div>
          <div className="text-2xl font-bold">{formatInr(booking.totalAmount)}</div>
        </div>
      </motion.div>

      {error && (
        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 px-4 py-3 text-xs font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleConfirm} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Passenger Details */}
        <div className="lg:col-span-7 liquid-glass rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold heading-tight">
              Passenger Manifest
            </h2>
            {savedPassengers.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setPassengers((prev) =>
                    prev.map((slot, i) => {
                      const sp = savedPassengers[i];
                      if (!sp) return slot;
                      return {
                        ...slot,
                        passengerName: sp.name,
                        passengerAge: sp.age,
                        passengerGender: sp.gender,
                      };
                    })
                  );
                }}
                className="px-3 py-1 rounded-full liquid-glass-pill text-[11px] font-medium text-[var(--accent-blue)] inline-flex items-center gap-1.5 cursor-pointer hover:bg-white/80"
              >
                <Users className="w-3 h-3" />
                Auto-Fill Saved
              </button>
            )}
          </div>

          {passengers.map((p, idx) => {
            const seatInfo = booking.bookingSeats[idx]?.seatInventory;
            const cls = seatInfo ? travelClassToLabel(seatInfo.coach.travelClass) : "3A";
            const berth = seatInfo ? getBerthInfo(cls, seatInfo.seatNumber) : null;
            return (
              <div
                key={p.seatInventoryId}
                className="liquid-glass-pill rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Passenger {idx + 1}</span>
                  <span className="text-[#0071E3] tabular-nums">
                    {seatInfo?.coach.coachCode} · Seat #{seatInfo?.seatNumber}{" "}
                    {berth ? `(${berth.full})` : ""}
                  </span>
                </div>
                {savedPassengers.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] text-[var(--text-muted)]">Quick select:</span>
                    {savedPassengers.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => {
                          const next = [...passengers];
                          next[idx] = {
                            ...next[idx],
                            passengerName: sp.name,
                            passengerAge: sp.age,
                            passengerGender: sp.gender,
                          };
                          setPassengers(next);
                        }}
                        className="px-2 py-0.5 rounded-full bg-white/75 hover:bg-white text-[11px] font-medium text-[var(--text-secondary)] border border-[var(--glass-border)] cursor-pointer"
                      >
                        {sp.name} ({sp.age})
                      </button>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <input
                    type="text"
                    required
                    value={p.passengerName}
                    onChange={(e) => {
                      const next = [...passengers];
                      next[idx] = { ...next[idx], passengerName: e.target.value };
                      setPassengers(next);
                    }}
                    placeholder="Full Name"
                    className="glass-input sm:col-span-6 rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    max={120}
                    value={p.passengerAge}
                    onChange={(e) => {
                      const next = [...passengers];
                      next[idx] = {
                        ...next[idx],
                        passengerAge: Number(e.target.value),
                      };
                      setPassengers(next);
                    }}
                    placeholder="Age"
                    className="glass-input sm:col-span-3 rounded-xl px-3 py-2 text-xs tabular-nums"
                  />
                  <select
                    value={p.passengerGender}
                    onChange={(e) => {
                      const next = [...passengers];
                      next[idx] = {
                        ...next[idx],
                        passengerGender: e.target.value as "MALE" | "FEMALE" | "OTHER",
                      };
                      setPassengers(next);
                    }}
                    className="glass-input sm:col-span-3 rounded-xl px-2.5 py-2 text-xs"
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>
            );
          })}
        </div>

        {/* Simulated Payment Sheet */}
        <div className="lg:col-span-5 liquid-glass rounded-3xl p-5 sm:p-6 space-y-5 h-fit">
          <div>
            <h2 className="text-base font-semibold heading-tight">
              Payment Sheet
            </h2>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              Protected checkout · Duplicate-safe payment
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl liquid-glass-pill">
            {(
              [
                { id: "UPI", label: "UPI", icon: Smartphone },
                { id: "CARD", label: "Card", icon: CreditCard },
                { id: "NETBANKING", label: "NetBank", icon: Landmark },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = method === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMethod(tab.id)}
                  className="relative py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {active && (
                    <motion.span
                      layoutId="pay-method"
                      transition={{ type: "spring", stiffness: 340, damping: 28 }}
                      className="absolute inset-0 rounded-xl btn-primary"
                    />
                  )}
                  <span
                    className={`relative z-10 flex items-center gap-1 transition-colors ${
                      active ? "text-white" : "text-[var(--text-secondary)]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Method-specific realistic input */}
          {method === "UPI" && (
            <div className="space-y-2">
              <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                UPI ID / VPA
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="name@okicici"
                className="glass-input w-full rounded-xl px-3 py-2 text-xs"
              />
              <div className="flex gap-1.5 text-[10px]">
                {["GPay", "PhonePe", "BHIM"].map((app) => (
                  <span
                    key={app}
                    className="px-2 py-0.5 rounded-full liquid-glass-pill text-[var(--text-secondary)]"
                  >
                    {app}
                  </span>
                ))}
              </div>
            </div>
          )}

          {method === "CARD" && (
            <div className="space-y-2.5">
              <input
                type="text"
                defaultValue="4532 •••• •••• 8910"
                className="glass-input w-full rounded-xl px-3 py-2 text-xs tabular-nums"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  defaultValue="09/29"
                  className="glass-input rounded-xl px-3 py-2 text-xs tabular-nums"
                />
                <input
                  type="password"
                  defaultValue="412"
                  className="glass-input rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>
          )}

          {method === "NETBANKING" && (
            <select
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="glass-input w-full rounded-xl px-3 py-2 text-xs"
            >
              <option>HDFC Bank</option>
              <option>ICICI Bank</option>
              <option>State Bank of India</option>
              <option>Axis Bank</option>
            </select>
          )}

          {/* Fare Breakdown */}
          <div className="liquid-glass-pill rounded-2xl p-3.5 space-y-1.5 text-xs tabular-nums">
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Ticket Base Fare ({passengers.length} pax)</span>
              <span>{formatInr(booking.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Convenience Fee</span>
              <span className="text-emerald-600 dark:text-emerald-400">₹0 (Direct)</span>
            </div>
            <div className="flex justify-between font-bold pt-1.5 border-t border-[var(--glass-border)]">
              <span>Total Payable</span>
              <span>{formatInr(booking.totalAmount)}</span>
            </div>
          </div>

          {/* Subtle Simulate Failure Toggle */}
          <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl liquid-glass-pill cursor-pointer">
            <div>
              <div className="text-xs font-medium">Simulate Payment Failure</div>
              <div className="text-[10px] text-[var(--text-muted)]">
                Test safe retry without losing seat hold
              </div>
            </div>
            <input
              type="checkbox"
              checked={simulateFailure}
              onChange={(e) => setSimulateFailure(e.target.checked)}
              className="w-4 h-4 accent-[#0071E3] cursor-pointer"
            />
          </label>

          <motion.button
            whileTap={{ scale: 0.98 }}
            disabled={submitting || secondsLeft === 0}
            type="submit"
            className="w-full py-3 rounded-2xl btn-primary text-sm font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            Pay {formatInr(booking.totalAmount)} & Confirm
          </motion.button>
        </div>
      </form>
    </div>
  );
}
