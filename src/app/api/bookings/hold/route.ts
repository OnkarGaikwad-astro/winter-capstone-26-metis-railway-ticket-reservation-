import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth, resolvePostgresUserId } from "@/lib/auth";
import { holdBookingSchema } from "@/lib/validators";
import { generatePnr } from "@/lib/booking-helpers";
import { getCurrentIstDateAndTime } from "@/lib/stations";
import { isPostgresAvailable } from "@/lib/db-mode";
import { getDemoStore, hydrateDemoBooking } from "@/lib/demo-store";
import { checkRateLimit } from "@/lib/rate-limit";

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface LockedSeatRow {
  id: string;
  trainId: string;
  coachId: string;
  seatNumber: number;
  journeyDate: string;
  status: string;
  heldByBookingId: string | null;
  holdExpiresAt: Date | null;
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const rl = checkRateLimit(`hold:${auth.user.userId}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded for seat holds. Please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
    );
  }

  try {
    const body = await request.json();
    const parsed = holdBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid hold request" },
        { status: 400 }
      );
    }

    const { trainId, journeyDate, seatIds, passengers } = parsed.data;
    const uniqueSeatIds = Array.from(new Set(seatIds)).sort();

    if (uniqueSeatIds.length === 0 || uniqueSeatIds.length > 6) {
      return NextResponse.json(
        { error: "Select between 1 and 6 unique seats" },
        { status: 400 }
      );
    }

    const istNow = getCurrentIstDateAndTime();
    if (journeyDate < istNow.date) {
      return NextResponse.json(
        { error: "Cannot book seats for a past date" },
        { status: 400 }
      );
    }

    if (!(await isPostgresAvailable())) {
      const store = getDemoStore();
      const targetTrain = store.trains.find((t) => t.id === trainId);
      if (
        targetTrain &&
        journeyDate === istNow.date &&
        targetTrain.departureTime <= istNow.time
      ) {
        return NextResponse.json(
          { error: "This train has already departed and cannot be booked" },
          { status: 400 }
        );
      }
      const now = new Date();
      const nowMs = now.getTime();
      const targetSeats = uniqueSeatIds.map((id) =>
        store.seats.find((s) => s.id === id)
      );

      if (targetSeats.some((s) => !s)) {
        return NextResponse.json(
          { error: "One or more requested seats were not found" },
          { status: 404 }
        );
      }

      const validSeats = targetSeats.filter((s): s is NonNullable<typeof s> => Boolean(s));
      const expiredOldBookingIds = new Set<string>();

      for (const seat of validSeats) {
        if (seat.trainId !== trainId || seat.journeyDate !== journeyDate) {
          return NextResponse.json(
            {
              error: `Seat ${seat.seatNumber} does not belong to the specified train and date`,
            },
            { status: 400 }
          );
        }

        const isAvailable = seat.status === "AVAILABLE";
        const isExpiredHold =
          seat.status === "HELD" &&
          seat.holdExpiresAt !== null &&
          new Date(seat.holdExpiresAt).getTime() < nowMs;

        if (!isAvailable && !isExpiredHold) {
          return NextResponse.json(
            {
              error: `Seat #${seat.seatNumber} is no longer available (currently ${seat.status})`,
            },
            { status: 409 }
          );
        }

        if (isExpiredHold && seat.heldByBookingId) {
          expiredOldBookingIds.add(seat.heldByBookingId);
        }
      }

      for (const b of store.bookings) {
        if (expiredOldBookingIds.has(b.id) && b.status === "HOLDING") {
          b.status = "EXPIRED";
          b.updatedAt = now.toISOString();
        }
      }

      let totalAmount = 0;
      for (const seat of validSeats) {
        const coach = store.coaches.find((c) => c.id === seat.coachId);
        if (!coach) {
          return NextResponse.json({ error: "Coach metadata missing" }, { status: 500 });
        }
        totalAmount += coach.baseFare;
      }

      const holdExpiresAt = new Date(nowMs + 5 * 60 * 1000);
      const bookingId = `booking_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const passengerMap = new Map(
        (passengers || []).map((p) => [p.seatInventoryId, p])
      );

      store.bookings.push({
        id: bookingId,
        pnr: generatePnr(),
        userId: auth.user.userId,
        trainId,
        journeyDate,
        status: "HOLDING",
        totalAmount,
        idempotencyKey: null,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      });

      validSeats.forEach((seat, idx) => {
        const p = passengerMap.get(seat.id);
        store.bookingSeats.push({
          id: `bs_${Date.now()}_${idx}`,
          bookingId,
          seatInventoryId: seat.id,
          passengerName: p?.passengerName || `${auth.user.name} (Pax ${idx + 1})`,
          passengerAge: p?.passengerAge ?? 25,
          passengerGender: p?.passengerGender || "MALE",
        });

        seat.status = "HELD";
        seat.heldByBookingId = bookingId;
        seat.holdExpiresAt = holdExpiresAt.toISOString();
        seat.version += 1;
      });

      return NextResponse.json(
        {
          booking: hydrateDemoBooking(bookingId),
          holdExpiresAt: holdExpiresAt.toISOString(),
        },
        { status: 201 }
      );
    }

    const pgTrain = await prisma.train.findUnique({
      where: { id: trainId },
      select: { departureTime: true },
    });
    if (
      pgTrain &&
      journeyDate === istNow.date &&
      pgTrain.departureTime <= istNow.time
    ) {
      return NextResponse.json(
        { error: "This train has already departed and cannot be booked" },
        { status: 400 }
      );
    }

    const pgUserId = await resolvePostgresUserId(auth.user);
    if (!pgUserId) {
      return NextResponse.json(
        { error: "Session expired. Please sign out and sign in again." },
        { status: 401 }
      );
    }

    const result = await prisma.$transaction(
      async (tx) => {
        // Row-level pessimistic lock in deterministic order to prevent deadlocks
        const lockedSeats = await tx.$queryRaw<LockedSeatRow[]>(
          Prisma.sql`
            SELECT id, "trainId", "coachId", "seatNumber", "journeyDate", status::text AS status, "heldByBookingId", "holdExpiresAt"
            FROM "SeatInventory"
            WHERE id IN (${Prisma.join(uniqueSeatIds)})
            ORDER BY id ASC
            FOR UPDATE
          `
        );

        if (lockedSeats.length !== uniqueSeatIds.length) {
          throw new ApiError(404, "One or more requested seats were not found");
        }

        const now = new Date();
        const expiredOldBookingIds = new Set<string>();

        for (const seat of lockedSeats) {
          if (seat.trainId !== trainId || seat.journeyDate !== journeyDate) {
            throw new ApiError(
              400,
              `Seat ${seat.seatNumber} does not belong to the specified train and date`
            );
          }

          const isAvailable = seat.status === "AVAILABLE";
          const isExpiredHold =
            seat.status === "HELD" &&
            seat.holdExpiresAt !== null &&
            new Date(seat.holdExpiresAt) < now;

          if (!isAvailable && !isExpiredHold) {
            throw new ApiError(
              409,
              `Seat #${seat.seatNumber} is no longer available (currently ${seat.status})`
            );
          }

          if (isExpiredHold && seat.heldByBookingId) {
            expiredOldBookingIds.add(seat.heldByBookingId);
          }
        }

        if (expiredOldBookingIds.size > 0) {
          await tx.booking.updateMany({
            where: {
              id: { in: Array.from(expiredOldBookingIds) },
              status: "HOLDING",
            },
            data: { status: "EXPIRED" },
          });
        }

        const coachIds = Array.from(new Set(lockedSeats.map((s) => s.coachId)));
        const coaches = await tx.coach.findMany({
          where: { id: { in: coachIds } },
          select: { id: true, baseFare: true, coachCode: true, travelClass: true },
        });
        const coachMap = new Map(coaches.map((c) => [c.id, c]));

        let totalAmount = 0;
        for (const seat of lockedSeats) {
          const coach = coachMap.get(seat.coachId);
          if (!coach) {
            throw new ApiError(500, "Coach metadata missing");
          }
          totalAmount += coach.baseFare;
        }

        const holdExpiresAt = new Date(now.getTime() + 5 * 60 * 1000);
        const passengerMap = new Map(
          (passengers || []).map((p) => [p.seatInventoryId, p])
        );

        const booking = await tx.booking.create({
          data: {
            pnr: generatePnr(),
            userId: pgUserId,
            trainId,
            journeyDate,
            status: "HOLDING",
            totalAmount,
            bookingSeats: {
              create: lockedSeats.map((seat, idx) => {
                const p = passengerMap.get(seat.id);
                return {
                  seatInventoryId: seat.id,
                  passengerName: p?.passengerName || `${auth.user.name} (Pax ${idx + 1})`,
                  passengerAge: p?.passengerAge ?? 25,
                  passengerGender: p?.passengerGender || "MALE",
                };
              }),
            },
          },
          include: {
            train: true,
            bookingSeats: {
              include: {
                seatInventory: {
                  include: {
                    coach: true,
                  },
                },
              },
            },
          },
        });

        await tx.seatInventory.updateMany({
          where: { id: { in: uniqueSeatIds } },
          data: {
            status: "HELD",
            heldByBookingId: booking.id,
            holdExpiresAt,
            version: { increment: 1 },
          },
        });

        return { booking, holdExpiresAt };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      }
    );

    return NextResponse.json(
      {
        booking: result.booking,
        holdExpiresAt: result.holdExpiresAt.toISOString(),
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof ApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Hold booking error:", err);
    return NextResponse.json(
      { error: "Failed to create seat hold" },
      { status: 500 }
    );
  }
}
