import crypto from "crypto";
import { Prisma, PrismaClient, TravelClass } from "@prisma/client";
import { prisma } from "./prisma";

type TxClient = Prisma.TransactionClient | PrismaClient;

/**
 * Releases all expired seat holds and marks their parent HOLDING bookings as EXPIRED.
 * Safe to call inside a transaction or standalone before queries.
 */
export async function releaseExpiredHolds(client: TxClient = prisma): Promise<number> {
  const now = new Date();

  const expiredSeats = await client.seatInventory.findMany({
    where: {
      status: "HELD",
      holdExpiresAt: {
        lt: now,
      },
    },
    select: {
      id: true,
      heldByBookingId: true,
    },
  });

  if (expiredSeats.length === 0) {
    return 0;
  }

  const bookingIds = Array.from(
    new Set(
      expiredSeats
        .map((s) => s.heldByBookingId)
        .filter((id): id is string => Boolean(id))
    )
  );

  await client.seatInventory.updateMany({
    where: {
      id: { in: expiredSeats.map((s) => s.id) },
      status: "HELD",
      holdExpiresAt: { lt: now },
    },
    data: {
      status: "AVAILABLE",
      heldByBookingId: null,
      holdExpiresAt: null,
      version: { increment: 1 },
    },
  });

  if (bookingIds.length > 0) {
    await client.booking.updateMany({
      where: {
        id: { in: bookingIds },
        status: "HOLDING",
      },
      data: {
        status: "EXPIRED",
      },
    });
  }

  return expiredSeats.length;
}

const PNR_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generatePnr(): string {
  const bytes = crypto.randomBytes(10);
  let pnr = "";
  for (let i = 0; i < 10; i++) {
    pnr += PNR_CHARS[bytes[i] % PNR_CHARS.length];
  }
  return pnr;
}

export function travelClassToLabel(tc: TravelClass | string): string {
  switch (tc) {
    case "CLASS_1A":
    case "1A":
      return "1A";
    case "CLASS_2A":
    case "2A":
      return "2A";
    case "CLASS_3A":
    case "3A":
      return "3A";
    case "SL":
      return "SL";
    case "CC":
      return "CC";
    default:
      return String(tc);
  }
}

export function labelToTravelClass(label: string): TravelClass | null {
  switch (label.toUpperCase()) {
    case "1A":
    case "CLASS_1A":
      return "CLASS_1A";
    case "2A":
    case "CLASS_2A":
      return "CLASS_2A";
    case "3A":
    case "CLASS_3A":
      return "CLASS_3A";
    case "SL":
      return "SL";
    case "CC":
      return "CC";
    default:
      return null;
  }
}

export function travelClassFullName(tc: string): string {
  switch (travelClassToLabel(tc)) {
    case "1A":
      return "AC First Class (1A)";
    case "2A":
      return "AC 2 Tier (2A)";
    case "3A":
      return "AC 3 Tier (3A)";
    case "SL":
      return "Sleeper (SL)";
    case "CC":
      return "AC Chair Car (CC)";
    default:
      return tc;
  }
}

export function formatDuration(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hrs}h ${mins.toString().padStart(2, "0")}m`;
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}
