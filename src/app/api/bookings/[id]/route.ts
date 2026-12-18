import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { releaseExpiredHolds } from "@/lib/booking-helpers";
import { isPostgresAvailable } from "@/lib/db-mode";
import { hydrateDemoBooking, releaseDemoExpiredHolds } from "@/lib/demo-store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;

    if (!(await isPostgresAvailable())) {
      releaseDemoExpiredHolds();
      const booking = hydrateDemoBooking(id);
      if (!booking) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }
      if (booking.userId !== auth.user.userId && auth.user.role !== "ADMIN") {
        return NextResponse.json(
          { error: "Forbidden: You do not have access to this booking" },
          { status: 403 }
        );
      }
      const holdExpiresAt =
        booking.bookingSeats[0]?.seatInventory?.holdExpiresAt ?? null;
      return NextResponse.json({ booking, holdExpiresAt }, { status: 200 });
    }

    await releaseExpiredHolds();

    const booking = await prisma.booking.findUnique({
      where: { id },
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
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    if (booking.userId !== auth.user.userId && auth.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: You do not have access to this booking" },
        { status: 403 }
      );
    }

    const holdExpiresAt =
      booking.bookingSeats[0]?.seatInventory?.holdExpiresAt ?? null;

    return NextResponse.json(
      { booking, holdExpiresAt },
      { status: 200 }
    );
  } catch (err) {
    console.error("Get booking error:", err);
    return NextResponse.json(
      { error: "Failed to fetch booking" },
      { status: 500 }
    );
  }
}
