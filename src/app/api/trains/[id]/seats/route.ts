import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { releaseExpiredHolds, travelClassToLabel } from "@/lib/booking-helpers";
import { getTodayIsoDate } from "@/lib/stations";
import { isPostgresAvailable } from "@/lib/db-mode";
import { getDemoStore, releaseDemoExpiredHolds } from "@/lib/demo-store";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const date = (searchParams.get("date") || getTodayIsoDate()).trim();
    const requestedCoachId = searchParams.get("coachId");

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { error: "Invalid date format. Use YYYY-MM-DD." },
        { status: 400 }
      );
    }

    if (!(await isPostgresAvailable())) {
      releaseDemoExpiredHolds();
      const store = getDemoStore();
      const train = store.trains.find((t) => t.id === id);
      if (!train) {
        return NextResponse.json({ error: "Train not found" }, { status: 404 });
      }
      const trainCoaches = store.coaches
        .filter((c) => c.trainId === train.id)
        .sort((a, b) => b.baseFare - a.baseFare || a.coachCode.localeCompare(b.coachCode));
      if (trainCoaches.length === 0) {
        return NextResponse.json({ error: "No coaches configured" }, { status: 404 });
      }
      const activeCoach =
        trainCoaches.find((c) => c.id === requestedCoachId) || trainCoaches[0];
      const nowMs = Date.now();

      const coaches = trainCoaches.map((c) => {
        const avail = store.seats.filter(
          (s) =>
            s.coachId === c.id &&
            s.journeyDate === date &&
            (s.status === "AVAILABLE" ||
              (s.status === "HELD" &&
                s.holdExpiresAt !== null &&
                new Date(s.holdExpiresAt).getTime() < nowMs))
        ).length;
        return {
          id: c.id,
          coachCode: c.coachCode,
          travelClass: travelClassToLabel(c.travelClass),
          totalSeats: c.totalSeats,
          baseFare: c.baseFare,
          availableSeats: avail,
        };
      });

      const seats = store.seats
        .filter(
          (s) =>
            s.trainId === train.id &&
            s.coachId === activeCoach.id &&
            s.journeyDate === date
        )
        .sort((a, b) => a.seatNumber - b.seatNumber)
        .map((s) => {
          const isExpired =
            s.status === "HELD" &&
            s.holdExpiresAt !== null &&
            new Date(s.holdExpiresAt).getTime() < nowMs;
          return {
            id: s.id,
            seatNumber: s.seatNumber,
            status: isExpired ? "AVAILABLE" : s.status,
            holdExpiresAt: isExpired ? null : s.holdExpiresAt,
          };
        });

      return NextResponse.json(
        {
          train,
          journeyDate: date,
          coaches,
          activeCoach: {
            id: activeCoach.id,
            coachCode: activeCoach.coachCode,
            travelClass: travelClassToLabel(activeCoach.travelClass),
            totalSeats: activeCoach.totalSeats,
            baseFare: activeCoach.baseFare,
          },
          seats,
        },
        { status: 200 }
      );
    }

    await releaseExpiredHolds();

    const train = await prisma.train.findUnique({
      where: { id },
      include: {
        coaches: {
          orderBy: [{ baseFare: "desc" }, { coachCode: "asc" }],
        },
      },
    });

    if (!train) {
      return NextResponse.json({ error: "Train not found" }, { status: 404 });
    }

    if (train.coaches.length === 0) {
      return NextResponse.json(
        { error: "No coaches configured for this train" },
        { status: 404 }
      );
    }

    const activeCoach =
      train.coaches.find((c) => c.id === requestedCoachId) || train.coaches[0];

    const now = new Date();
    const seatsRaw = await prisma.seatInventory.findMany({
      where: {
        trainId: train.id,
        coachId: activeCoach.id,
        journeyDate: date,
      },
      orderBy: { seatNumber: "asc" },
    });

    const allCoachStats = await prisma.seatInventory.groupBy({
      by: ["coachId", "status"],
      where: {
        trainId: train.id,
        journeyDate: date,
      },
      _count: { _all: true },
    });

    const coaches = train.coaches.map((c) => {
      const availRow = allCoachStats.find(
        (s) => s.coachId === c.id && s.status === "AVAILABLE"
      );
      return {
        id: c.id,
        coachCode: c.coachCode,
        travelClass: travelClassToLabel(c.travelClass),
        totalSeats: c.totalSeats,
        baseFare: c.baseFare,
        availableSeats: availRow?._count._all ?? 0,
      };
    });

    const seats = seatsRaw.map((s) => {
      const isExpiredHold =
        s.status === "HELD" && s.holdExpiresAt !== null && s.holdExpiresAt < now;
      return {
        id: s.id,
        seatNumber: s.seatNumber,
        status: isExpiredHold ? "AVAILABLE" : s.status,
        holdExpiresAt: isExpiredHold ? null : s.holdExpiresAt,
      };
    });

    return NextResponse.json(
      {
        train: {
          id: train.id,
          trainNumber: train.trainNumber,
          name: train.name,
          sourceStation: train.sourceStation,
          destStation: train.destStation,
          departureTime: train.departureTime,
          arrivalTime: train.arrivalTime,
          durationMinutes: train.durationMinutes,
        },
        journeyDate: date,
        coaches,
        activeCoach: {
          id: activeCoach.id,
          coachCode: activeCoach.coachCode,
          travelClass: travelClassToLabel(activeCoach.travelClass),
          totalSeats: activeCoach.totalSeats,
          baseFare: activeCoach.baseFare,
        },
        seats,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("Seat map error:", err);
    return NextResponse.json(
      { error: "Failed to load seat map" },
      { status: 500 }
    );
  }
}
