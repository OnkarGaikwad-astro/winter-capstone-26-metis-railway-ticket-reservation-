import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { releaseExpiredHolds } from "@/lib/booking-helpers";
import { isPostgresAvailable } from "@/lib/db-mode";
import {
  getDemoStore,
  hydrateDemoBooking,
  releaseDemoExpiredHolds,
} from "@/lib/demo-store";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    if (!(await isPostgresAvailable())) {
      releaseDemoExpiredHolds();
      const store = getDemoStore();
      const bookings = store.bookings
        .filter((b) => b.userId === auth.user.userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((b) => hydrateDemoBooking(b.id))
        .filter(Boolean);
      return NextResponse.json({ bookings }, { status: 200 });
    }

    await releaseExpiredHolds();

    const bookings = await prisma.booking.findMany({
      where: { userId: auth.user.userId },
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
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ bookings }, { status: 200 });
  } catch (err) {
    console.error("My bookings error:", err);
    return NextResponse.json(
      { error: "Failed to load bookings" },
      { status: 500 }
    );
  }
}
