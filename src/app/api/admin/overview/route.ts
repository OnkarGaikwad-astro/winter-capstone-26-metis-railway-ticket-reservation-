import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { releaseExpiredHolds, travelClassToLabel } from "@/lib/booking-helpers";
import { isPostgresAvailable } from "@/lib/db-mode";
import {
  getDemoStore,
  hydrateDemoBooking,
  releaseDemoExpiredHolds,
} from "@/lib/demo-store";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    if (!(await isPostgresAvailable())) {
      releaseDemoExpiredHolds();
      const store = getDemoStore();
      const nowMs = Date.now();
      const activeHeldSeats = store.seats.filter(
        (s) =>
          s.status === "HELD" &&
          s.holdExpiresAt !== null &&
          new Date(s.holdExpiresAt).getTime() > nowMs
      ).length;
      const totalRevenue = store.payments
        .filter((p) => p.status === "SUCCESS")
        .reduce((acc, p) => acc + p.amount, 0);

      const stats = {
        totalTrains: store.trains.length,
        totalCoaches: store.coaches.length,
        activeHeldSeats,
        totalRevenue,
        confirmedBookings: store.bookings.filter((b) => b.status === "CONFIRMED").length,
        holdingBookings: store.bookings.filter((b) => b.status === "HOLDING").length,
        cancelledBookings: store.bookings.filter((b) => b.status === "CANCELLED").length,
        expiredBookings: store.bookings.filter((b) => b.status === "EXPIRED").length,
      };

      const formattedTrains = store.trains.map((t) => ({
        ...t,
        coaches: store.coaches
          .filter((c) => c.trainId === t.id)
          .map((c) => ({
            ...c,
            travelClass: travelClassToLabel(c.travelClass),
          })),
      }));

      const recentBookings = [...store.bookings]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 25)
        .map((b) => {
          const hydrated = hydrateDemoBooking(b.id)!;
          const u = store.users.find((usr) => usr.id === b.userId);
          return {
            ...hydrated,
            user: {
              id: u?.id || b.userId,
              name: u?.name || "Passenger",
              email: u?.email || "",
            },
          };
        });

      return NextResponse.json(
        { stats, trains: formattedTrains, recentBookings },
        { status: 200 }
      );
    }

    await releaseExpiredHolds();

    const [trains, bookings, revenueAgg, activeHolds] = await Promise.all([
      prisma.train.findMany({
        include: {
          coaches: {
            orderBy: { baseFare: "desc" },
          },
        },
        orderBy: { trainNumber: "asc" },
      }),
      prisma.booking.findMany({
        include: {
          user: { select: { id: true, name: true, email: true } },
          train: { select: { trainNumber: true, name: true, sourceStation: true, destStation: true } },
          bookingSeats: {
            include: {
              seatInventory: {
                include: { coach: true },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.payment.aggregate({
        where: { status: "SUCCESS" },
        _sum: { amount: true },
      }),
      prisma.seatInventory.count({
        where: {
          status: "HELD",
          holdExpiresAt: { gt: new Date() },
        },
      }),
    ]);

    const statusCounts = await prisma.booking.groupBy({
      by: ["status"],
      _count: { _all: true },
    });

    const stats = {
      totalTrains: trains.length,
      totalCoaches: trains.reduce((acc, t) => acc + t.coaches.length, 0),
      activeHeldSeats: activeHolds,
      totalRevenue: revenueAgg._sum.amount ?? 0,
      confirmedBookings:
        statusCounts.find((s) => s.status === "CONFIRMED")?._count._all ?? 0,
      holdingBookings:
        statusCounts.find((s) => s.status === "HOLDING")?._count._all ?? 0,
      cancelledBookings:
        statusCounts.find((s) => s.status === "CANCELLED")?._count._all ?? 0,
      expiredBookings:
        statusCounts.find((s) => s.status === "EXPIRED")?._count._all ?? 0,
    };

    const formattedTrains = trains.map((t) => ({
      ...t,
      coaches: t.coaches.map((c) => ({
        ...c,
        travelClass: travelClassToLabel(c.travelClass),
      })),
    }));

    return NextResponse.json(
      {
        stats,
        trains: formattedTrains,
        recentBookings: bookings,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("Admin overview error:", err);
    return NextResponse.json(
      { error: "Failed to load admin overview" },
      { status: 500 }
    );
  }
}
