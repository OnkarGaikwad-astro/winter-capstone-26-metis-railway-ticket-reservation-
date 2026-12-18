import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth, resolvePostgresUserId } from "@/lib/auth";
import { isPostgresAvailable } from "@/lib/db-mode";
import { getDemoStore, hydrateDemoBooking } from "@/lib/demo-store";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const { id: bookingId } = await context.params;

    if (!(await isPostgresAvailable())) {
      const store = getDemoStore();
      const booking = store.bookings.find((b) => b.id === bookingId);
      if (!booking) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }
      if (
        booking.userId !== auth.user.userId &&
        auth.user.role !== "ADMIN"
      ) {
        return NextResponse.json(
          { error: "Forbidden: You cannot cancel another user's booking" },
          { status: 403 }
        );
      }
      if (booking.status === "CANCELLED") {
        return NextResponse.json(
          { error: "Booking is already cancelled" },
          { status: 409 }
        );
      }
      if (booking.status === "EXPIRED") {
        return NextResponse.json(
          { error: "Cannot cancel an expired booking" },
          { status: 409 }
        );
      }

      const bSeats = store.bookingSeats.filter((bs) => bs.bookingId === booking.id);
      for (const bs of bSeats) {
        const seat = store.seats.find((s) => s.id === bs.seatInventoryId);
        if (seat && seat.heldByBookingId === booking.id) {
          seat.status = "AVAILABLE";
          seat.heldByBookingId = null;
          seat.holdExpiresAt = null;
          seat.version += 1;
        }
      }

      for (const p of store.payments) {
        if (p.bookingId === booking.id && p.status === "SUCCESS") {
          p.status = "REFUNDED";
        }
      }

      booking.status = "CANCELLED";
      booking.updatedAt = new Date().toISOString();

      return NextResponse.json(
        { booking: hydrateDemoBooking(booking.id) },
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

    const outcome = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: string }[]>(
        Prisma.sql`SELECT id FROM "Booking" WHERE id = ${bookingId} FOR UPDATE`
      );

      if (locked.length === 0) {
        return { status: 404, body: { error: "Booking not found" } };
      }

      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          bookingSeats: true,
          payments: true,
        },
      });

      if (!booking) {
        return { status: 404, body: { error: "Booking not found" } };
      }

      if (
        booking.userId !== pgUserId &&
        auth.user.role !== "ADMIN"
      ) {
        return {
          status: 403,
          body: { error: "Forbidden: You cannot cancel another user's booking" },
        };
      }

      if (booking.status === "CANCELLED") {
        return {
          status: 409,
          body: { error: "Booking is already cancelled" },
        };
      }

      if (booking.status === "EXPIRED") {
        return {
          status: 409,
          body: { error: "Cannot cancel an expired booking" },
        };
      }

      const seatIds = booking.bookingSeats
        .map((bs) => bs.seatInventoryId)
        .sort();

      if (seatIds.length > 0) {
        await tx.$queryRaw`
          SELECT id FROM "SeatInventory"
          WHERE id IN (${Prisma.join(seatIds)})
          ORDER BY id ASC
          FOR UPDATE
        `;

        await tx.seatInventory.updateMany({
          where: {
            id: { in: seatIds },
            heldByBookingId: booking.id,
          },
          data: {
            status: "AVAILABLE",
            heldByBookingId: null,
            holdExpiresAt: null,
            version: { increment: 1 },
          },
        });
      }

      await tx.payment.updateMany({
        where: {
          bookingId: booking.id,
          status: "SUCCESS",
        },
        data: {
          status: "REFUNDED",
        },
      });

      const updatedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: { status: "CANCELLED" },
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
        body: { booking: updatedBooking },
      };
    });

    return NextResponse.json(outcome.body, { status: outcome.status });
  } catch (err) {
    console.error("Cancel booking error:", err);
    return NextResponse.json(
      { error: "Failed to cancel booking" },
      { status: 500 }
    );
  }
}
