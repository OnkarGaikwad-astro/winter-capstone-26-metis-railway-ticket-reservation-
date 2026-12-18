import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth, resolvePostgresUserId } from "@/lib/auth";
import { confirmBookingSchema } from "@/lib/validators";
import { isPostgresAvailable } from "@/lib/db-mode";
import { getDemoStore, hydrateDemoBooking } from "@/lib/demo-store";

interface TxOutcome {
  status: number;
  body: Record<string, unknown>;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const idempotencyKey = request.headers.get("Idempotency-Key")?.trim();
  if (!idempotencyKey) {
    return NextResponse.json(
      { error: "Idempotency-Key header is required" },
      { status: 400 }
    );
  }

  try {
    const { id: bookingId } = await context.params;
    const rawBody = await request.json().catch(() => ({}));
    const parsed = confirmBookingSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid confirmation payload" },
        { status: 400 }
      );
    }

    const { method, simulateFailure, passengers } = parsed.data;

    if (!(await isPostgresAvailable())) {
      const store = getDemoStore();
      const booking = store.bookings.find((b) => b.id === bookingId);
      if (!booking) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }
      if (booking.userId !== auth.user.userId) {
        return NextResponse.json(
          { error: "Forbidden: You do not own this booking" },
          { status: 403 }
        );
      }

      const existingPayment = store.payments.find(
        (p) => p.idempotencyKey === idempotencyKey
      );
      if (
        (existingPayment && existingPayment.bookingId === booking.id) ||
        booking.idempotencyKey === idempotencyKey
      ) {
        return NextResponse.json(
          {
            booking: hydrateDemoBooking(booking.id),
            payment:
              existingPayment ||
              store.payments.find((p) => p.bookingId === booking.id) ||
              null,
            idempotentReplay: true,
          },
          { status: 200 }
        );
      }
      if (existingPayment && existingPayment.bookingId !== booking.id) {
        return NextResponse.json(
          { error: "Idempotency-Key already used for another booking" },
          { status: 409 }
        );
      }

      if (booking.status === "CONFIRMED") {
        return NextResponse.json(
          { error: "Booking is already confirmed" },
          { status: 409 }
        );
      }
      if (booking.status === "CANCELLED") {
        return NextResponse.json(
          { error: "Booking has been cancelled" },
          { status: 409 }
        );
      }
      if (booking.status === "EXPIRED") {
        return NextResponse.json(
          { error: "Seat hold has expired. Please select seats again." },
          { status: 410 }
        );
      }

      const bSeats = store.bookingSeats.filter((bs) => bs.bookingId === booking.id);
      const seatRows = bSeats
        .map((bs) => store.seats.find((s) => s.id === bs.seatInventoryId))
        .filter((s): s is NonNullable<typeof s> => Boolean(s));

      const nowMs = Date.now();
      const isHoldValid =
        seatRows.length === bSeats.length &&
        seatRows.every(
          (s) =>
            s.status === "HELD" &&
            s.heldByBookingId === booking.id &&
            s.holdExpiresAt !== null &&
            new Date(s.holdExpiresAt).getTime() >= nowMs
        );

      if (!isHoldValid) {
        for (const s of seatRows) {
          if (s.heldByBookingId === booking.id && s.status === "HELD") {
            s.status = "AVAILABLE";
            s.heldByBookingId = null;
            s.holdExpiresAt = null;
            s.version += 1;
          }
        }
        booking.status = "EXPIRED";
        booking.updatedAt = new Date().toISOString();
        return NextResponse.json(
          { error: "Seat hold has expired. Seats have been released." },
          { status: 410 }
        );
      }

      if (passengers && passengers.length > 0) {
        for (const p of passengers) {
          const target = bSeats.find(
            (bs) => bs.seatInventoryId === p.seatInventoryId
          );
          if (target) {
            target.passengerName = p.passengerName;
            target.passengerAge = p.passengerAge;
            target.passengerGender = p.passengerGender;
          }
        }
      }

      if (simulateFailure) {
        const failedPayment = {
          id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          bookingId: booking.id,
          amount: booking.totalAmount,
          status: "FAILED" as const,
          method,
          idempotencyKey,
          createdAt: new Date().toISOString(),
        };
        store.payments.push(failedPayment);
        return NextResponse.json(
          {
            error:
              "Simulated payment failure. Your seat hold is still active—please retry with a new Idempotency-Key.",
            payment: failedPayment,
          },
          { status: 402 }
        );
      }

      const payment = {
        id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        bookingId: booking.id,
        amount: booking.totalAmount,
        status: "SUCCESS" as const,
        method,
        idempotencyKey,
        createdAt: new Date().toISOString(),
      };
      store.payments.push(payment);

      for (const s of seatRows) {
        s.status = "BOOKED";
        s.holdExpiresAt = null;
        s.version += 1;
      }

      booking.status = "CONFIRMED";
      booking.idempotencyKey = idempotencyKey;
      booking.updatedAt = new Date().toISOString();

      return NextResponse.json(
        {
          booking: hydrateDemoBooking(booking.id),
          payment,
          idempotentReplay: false,
        },
        { status: 200 }
      );
    }

    const pgUserId = await resolvePostgresUserId(auth.user);
    if (!pgUserId) {
      return NextResponse.json(
        { error: "Session expired. Please sign out and sign in again." },
        { status: 401 }
      );
    }

    const outcome = await prisma.$transaction<TxOutcome>(
      async (tx) => {
        // 1. Lock the Booking row to serialize concurrent confirmation attempts
        const lockedBookings = await tx.$queryRaw<{ id: string }[]>(
          Prisma.sql`SELECT id FROM "Booking" WHERE id = ${bookingId} FOR UPDATE`
        );

        if (lockedBookings.length === 0) {
          return { status: 404, body: { error: "Booking not found" } };
        }

        // 2. Check idempotency key on Payment or Booking first
        const existingPayment = await tx.payment.findUnique({
          where: { idempotencyKey },
        });

        const booking = await tx.booking.findUnique({
          where: { id: bookingId },
          include: {
            train: true,
            bookingSeats: {
              include: {
                seatInventory: {
                  include: { coach: true },
                },
              },
            },
            payments: {
              orderBy: { createdAt: "desc" },
            },
          },
        });

        if (!booking) {
          return { status: 404, body: { error: "Booking not found" } };
        }

        // 3. Ownership check
        if (booking.userId !== pgUserId) {
          return {
            status: 403,
            body: { error: "Forbidden: You do not own this booking" },
          };
        }

        // 4. Return exact cached result on idempotent replay
        if (
          (existingPayment && existingPayment.bookingId === booking.id) ||
          booking.idempotencyKey === idempotencyKey
        ) {
          return {
            status: 200,
            body: {
              booking,
              payment: existingPayment || booking.payments[0] || null,
              idempotentReplay: true,
            },
          };
        }

        if (existingPayment && existingPayment.bookingId !== booking.id) {
          return {
            status: 409,
            body: { error: "Idempotency-Key already used for another booking" },
          };
        }

        // 5. Check booking lifecycle state
        if (booking.status === "CONFIRMED") {
          return {
            status: 409,
            body: { error: "Booking is already confirmed" },
          };
        }
        if (booking.status === "CANCELLED") {
          return {
            status: 409,
            body: { error: "Booking has been cancelled" },
          };
        }
        if (booking.status === "EXPIRED") {
          return {
            status: 410,
            body: { error: "Seat hold has expired. Please select seats again." },
          };
        }

        // 6. Lock associated SeatInventory rows
        const seatIds = booking.bookingSeats
          .map((bs) => bs.seatInventoryId)
          .sort();

        const lockedSeats = await tx.$queryRaw<
          {
            id: string;
            status: string;
            heldByBookingId: string | null;
            holdExpiresAt: Date | null;
          }[]
        >(
          Prisma.sql`
            SELECT id, status::text AS status, "heldByBookingId", "holdExpiresAt"
            FROM "SeatInventory"
            WHERE id IN (${Prisma.join(seatIds)})
            ORDER BY id ASC
            FOR UPDATE
          `
        );

        const now = new Date();
        const isHoldValid =
          lockedSeats.length === seatIds.length &&
          lockedSeats.every(
            (s) =>
              s.status === "HELD" &&
              s.heldByBookingId === booking.id &&
              s.holdExpiresAt !== null &&
              new Date(s.holdExpiresAt) >= now
          );

        if (!isHoldValid) {
          // Persist EXPIRED status & release any seats still pointing to this booking
          await tx.seatInventory.updateMany({
            where: {
              id: { in: seatIds },
              heldByBookingId: booking.id,
              status: "HELD",
            },
            data: {
              status: "AVAILABLE",
              heldByBookingId: null,
              holdExpiresAt: null,
              version: { increment: 1 },
            },
          });

          await tx.booking.update({
            where: { id: booking.id },
            data: { status: "EXPIRED" },
          });

          return {
            status: 410,
            body: {
              error: "Seat hold has expired. Seats have been released.",
            },
          };
        }

        // 7. Update passenger details if provided at checkout
        if (passengers && passengers.length > 0) {
          for (const p of passengers) {
            await tx.bookingSeat.updateMany({
              where: {
                bookingId: booking.id,
                seatInventoryId: p.seatInventoryId,
              },
              data: {
                passengerName: p.passengerName,
                passengerAge: p.passengerAge,
                passengerGender: p.passengerGender,
              },
            });
          }
        }

        // 8. Simulated Payment Failure mode (safe retry without losing hold)
        if (simulateFailure) {
          const failedPayment = await tx.payment.create({
            data: {
              bookingId: booking.id,
              amount: booking.totalAmount,
              status: "FAILED",
              method,
              idempotencyKey,
            },
          });

          return {
            status: 402,
            body: {
              error:
                "Simulated payment failure. Your seat hold is still active—please retry with a new Idempotency-Key.",
              payment: failedPayment,
            },
          };
        }

        // 9. Payment Success -> Confirm Booking & Mark Seats BOOKED
        const payment = await tx.payment.create({
          data: {
            bookingId: booking.id,
            amount: booking.totalAmount,
            status: "SUCCESS",
            method,
            idempotencyKey,
          },
        });

        await tx.seatInventory.updateMany({
          where: { id: { in: seatIds } },
          data: {
            status: "BOOKED",
            holdExpiresAt: null,
            version: { increment: 1 },
          },
        });

        const confirmedBooking = await tx.booking.update({
          where: { id: booking.id },
          data: {
            status: "CONFIRMED",
            idempotencyKey,
          },
          include: {
            train: true,
            bookingSeats: {
              include: {
                seatInventory: {
                  include: { coach: true },
                },
              },
            },
            payments: {
              orderBy: { createdAt: "desc" },
            },
          },
        });

        return {
          status: 200,
          body: {
            booking: confirmedBooking,
            payment,
            idempotentReplay: false,
          },
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      }
    );

    return NextResponse.json(outcome.body, { status: outcome.status });
  } catch (err) {
    console.error("Confirm booking error:", err);
    return NextResponse.json(
      { error: "Failed to confirm booking" },
      { status: 500 }
    );
  }
}
