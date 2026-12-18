import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { createTrainSchema } from "@/lib/validators";
import { labelToTravelClass } from "@/lib/booking-helpers";
import { getUpcomingDates } from "@/lib/stations";
import { isPostgresAvailable } from "@/lib/db-mode";
import { getDemoStore } from "@/lib/demo-store";

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = createTrainSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid train payload" },
        { status: 400 }
      );
    }

    const {
      trainNumber,
      name,
      sourceStation,
      destStation,
      departureTime,
      arrivalTime,
      durationMinutes,
      coaches,
    } = parsed.data;

    if (!(await isPostgresAvailable())) {
      const store = getDemoStore();
      if (store.trains.some((t) => t.trainNumber === trainNumber)) {
        return NextResponse.json(
          { error: `Train ${trainNumber} already exists` },
          { status: 409 }
        );
      }
      const trainId = `train_${trainNumber}_${Date.now()}`;
      const newTrain = {
        id: trainId,
        trainNumber,
        name,
        sourceStation,
        destStation,
        departureTime,
        arrivalTime,
        durationMinutes,
      };
      store.trains.push(newTrain);

      const dates = getUpcomingDates(7);
      const createdCoaches = [];
      for (const c of coaches) {
        const coachCode = c.coachCode.toUpperCase();
        const coachId = `coach_${trainNumber}_${coachCode}_${Date.now()}`;
        const newCoach = {
          id: coachId,
          trainId,
          coachCode,
          travelClass: c.travelClass,
          totalSeats: c.totalSeats,
          baseFare: c.baseFare,
        };
        store.coaches.push(newCoach);
        createdCoaches.push(newCoach);

        for (const date of dates) {
          for (let s = 1; s <= c.totalSeats; s++) {
            store.seats.push({
              id: `seat_${trainNumber}_${coachCode}_${date}_${s}`,
              trainId,
              coachId,
              seatNumber: s,
              journeyDate: date,
              status: "AVAILABLE",
              heldByBookingId: null,
              holdExpiresAt: null,
              version: 0,
            });
          }
        }
      }

      return NextResponse.json(
        { train: { ...newTrain, coaches: createdCoaches } },
        { status: 201 }
      );
    }

    const existing = await prisma.train.findUnique({
      where: { trainNumber },
    });
    if (existing) {
      return NextResponse.json(
        { error: `Train ${trainNumber} already exists` },
        { status: 409 }
      );
    }

    const dates = getUpcomingDates(7);

    const train = await prisma.$transaction(async (tx) => {
      const createdTrain = await tx.train.create({
        data: {
          trainNumber,
          name,
          sourceStation,
          destStation,
          departureTime,
          arrivalTime,
          durationMinutes,
        },
      });

      for (const c of coaches) {
        const tc = labelToTravelClass(c.travelClass);
        if (!tc) {
          throw new Error(`Invalid travel class: ${c.travelClass}`);
        }

        const createdCoach = await tx.coach.create({
          data: {
            trainId: createdTrain.id,
            coachCode: c.coachCode.toUpperCase(),
            travelClass: tc,
            totalSeats: c.totalSeats,
            baseFare: c.baseFare,
          },
        });

        const inventoryRows: {
          trainId: string;
          coachId: string;
          seatNumber: number;
          journeyDate: string;
        }[] = [];

        for (const date of dates) {
          for (let s = 1; s <= c.totalSeats; s++) {
            inventoryRows.push({
              trainId: createdTrain.id,
              coachId: createdCoach.id,
              seatNumber: s,
              journeyDate: date,
            });
          }
        }

        await tx.seatInventory.createMany({
          data: inventoryRows,
        });
      }

      return tx.train.findUnique({
        where: { id: createdTrain.id },
        include: { coaches: true },
      });
    });

    return NextResponse.json({ train }, { status: 201 });
  } catch (err) {
    console.error("Create train error:", err);
    return NextResponse.json(
      { error: "Failed to create train" },
      { status: 500 }
    );
  }
}
