import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { releaseExpiredHolds, travelClassToLabel } from "@/lib/booking-helpers";
import { getCurrentIstDateAndTime, getTodayIsoDate } from "@/lib/stations";
import { isPostgresAvailable } from "@/lib/db-mode";
import { getDemoStore, releaseDemoExpiredHolds } from "@/lib/demo-store";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const source = (searchParams.get("source") || "").trim();
    const destination = (searchParams.get("destination") || "").trim();
    const date = (searchParams.get("date") || getTodayIsoDate()).trim();
    const travelClass = (searchParams.get("class") || "").trim().toUpperCase();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { error: "Invalid date format. Use YYYY-MM-DD." },
        { status: 400 }
      );
    }

    const istNow = getCurrentIstDateAndTime();
    if (date < istNow.date) {
      return NextResponse.json({ trains: [], date }, { status: 200 });
    }
    const isToday = date === istNow.date;

    if (!(await isPostgresAvailable())) {
      releaseDemoExpiredHolds();
      const store = getDemoStore();
      const nowMs = Date.now();

      const results = store.trains
        .filter((t) => {
          if (isToday && t.departureTime <= istNow.time) {
            return false;
          }
          const matchSrc = source
            ? t.sourceStation.toLowerCase().includes(source.toLowerCase())
            : true;
          const matchDst = destination
            ? t.destStation.toLowerCase().includes(destination.toLowerCase())
            : true;
          return matchSrc && matchDst;
        })
        .sort((a, b) => a.departureTime.localeCompare(b.departureTime))
        .map((train) => {
          const trainCoaches = store.coaches
            .filter((c) => c.trainId === train.id)
            .sort((a, b) => b.baseFare - a.baseFare);
          const trainSeats = store.seats.filter(
            (s) => s.trainId === train.id && s.journeyDate === date
          );

          const classMap = new Map<
            string,
            {
              travelClass: string;
              baseFare: number;
              totalSeats: number;
              availableSeats: number;
              coaches: number;
            }
          >();

          for (const coach of trainCoaches) {
            const label = travelClassToLabel(coach.travelClass);
            if (travelClass && travelClass !== "ALL" && label !== travelClass) {
              continue;
            }
            const seatsForCoach = trainSeats.filter((s) => s.coachId === coach.id);
            const availableCount = seatsForCoach.filter(
              (s) =>
                s.status === "AVAILABLE" ||
                (s.status === "HELD" &&
                  s.holdExpiresAt !== null &&
                  new Date(s.holdExpiresAt).getTime() < nowMs)
            ).length;

            const existing = classMap.get(label);
            if (existing) {
              existing.totalSeats += seatsForCoach.length;
              existing.availableSeats += availableCount;
              existing.baseFare = Math.min(existing.baseFare, coach.baseFare);
              existing.coaches += 1;
            } else {
              classMap.set(label, {
                travelClass: label,
                baseFare: coach.baseFare,
                totalSeats: seatsForCoach.length,
                availableSeats: availableCount,
                coaches: 1,
              });
            }
          }

          const classes = Array.from(classMap.values());
          return {
            ...train,
            journeyDate: date,
            classes,
            totalAvailable: classes.reduce((acc, c) => acc + c.availableSeats, 0),
          };
        })
        .filter((t) => t.classes.length > 0);

      return NextResponse.json({ trains: results, date }, { status: 200 });
    }

    await releaseExpiredHolds();

    const trains = await prisma.train.findMany({
      where: {
        ...(source
          ? { sourceStation: { contains: source, mode: "insensitive" } }
          : {}),
        ...(destination
          ? { destStation: { contains: destination, mode: "insensitive" } }
          : {}),
      },
      include: {
        coaches: {
          orderBy: { baseFare: "desc" },
        },
        seatInventories: {
          where: {
            journeyDate: date,
          },
          select: {
            coachId: true,
            status: true,
            holdExpiresAt: true,
          },
        },
      },
      orderBy: { departureTime: "asc" },
    });

    const now = new Date();

    const results = trains
      .filter((train) => !(isToday && train.departureTime <= istNow.time))
      .map((train) => {
        const classSummaryMap = new Map<
          string,
          {
            travelClass: string;
            baseFare: number;
            totalSeats: number;
            availableSeats: number;
            coaches: number;
          }
        >();

        for (const coach of train.coaches) {
          const label = travelClassToLabel(coach.travelClass);
          if (travelClass && travelClass !== "ALL" && label !== travelClass) {
            continue;
          }

          const seatsForCoach = train.seatInventories.filter(
            (s) => s.coachId === coach.id
          );
          const availableCount = seatsForCoach.filter(
            (s) =>
              s.status === "AVAILABLE" ||
              (s.status === "HELD" && s.holdExpiresAt !== null && s.holdExpiresAt < now)
          ).length;

          const existing = classSummaryMap.get(label);
          if (existing) {
            existing.totalSeats += seatsForCoach.length;
            existing.availableSeats += availableCount;
            existing.baseFare = Math.min(existing.baseFare, coach.baseFare);
            existing.coaches += 1;
          } else {
            classSummaryMap.set(label, {
              travelClass: label,
              baseFare: coach.baseFare,
              totalSeats: seatsForCoach.length,
              availableSeats: availableCount,
              coaches: 1,
            });
          }
        }

        const classes = Array.from(classSummaryMap.values());
        return {
          id: train.id,
          trainNumber: train.trainNumber,
          name: train.name,
          sourceStation: train.sourceStation,
          destStation: train.destStation,
          departureTime: train.departureTime,
          arrivalTime: train.arrivalTime,
          durationMinutes: train.durationMinutes,
          journeyDate: date,
          classes,
          totalAvailable: classes.reduce((acc, c) => acc + c.availableSeats, 0),
        };
      })
      .filter((t) => t.classes.length > 0);

    return NextResponse.json({ trains: results, date }, { status: 200 });
  } catch (err) {
    console.error("Train search error:", err);
    return NextResponse.json(
      { error: "Failed to search trains" },
      { status: 500 }
    );
  }
}
