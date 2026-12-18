import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { isPostgresAvailable } from "@/lib/db-mode";
import { getDemoStore } from "@/lib/demo-store";

/**
 * Admin-only operational endpoint to backdate a hold's expiry timestamp
 * so stale holds can be reclaimed immediately.
 */
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const { id: bookingId } = await context.params;
    const pastDate = new Date(Date.now() - 60_000);

    if (!(await isPostgresAvailable())) {
      const store = getDemoStore();
      const booking = store.bookings.find((b) => b.id === bookingId);
      if (!booking) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }
      for (const s of store.seats) {
        if (s.heldByBookingId === bookingId && s.status === "HELD") {
          s.holdExpiresAt = pastDate.toISOString();
        }
      }
      return NextResponse.json({ ok: true, holdExpiresAt: pastDate.toISOString() });
    }

    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    await prisma.seatInventory.updateMany({
      where: { heldByBookingId: bookingId, status: "HELD" },
      data: { holdExpiresAt: pastDate },
    });

    return NextResponse.json({ ok: true, holdExpiresAt: pastDate.toISOString() });
  } catch (err) {
    console.error("Expire hold error:", err);
    return NextResponse.json(
      { error: "Failed to expire hold" },
      { status: 500 }
    );
  }
}
