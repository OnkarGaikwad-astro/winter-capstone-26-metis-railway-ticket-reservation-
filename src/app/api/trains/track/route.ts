import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isPostgresAvailable } from "@/lib/db-mode";
import { getDemoStore } from "@/lib/demo-store";
import { buildLiveTrainStatus } from "@/lib/train-routes";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();

    let trains: {
      id: string;
      trainNumber: string;
      name: string;
      sourceStation: string;
      destStation: string;
      departureTime: string;
      arrivalTime: string;
      durationMinutes: number;
    }[] = [];

    if (await isPostgresAvailable()) {
      trains = await prisma.train.findMany({
        orderBy: { trainNumber: "asc" },
      });
    } else {
      trains = [...getDemoStore().trains].sort((a, b) =>
        a.trainNumber.localeCompare(b.trainNumber)
      );
    }

    if (trains.length === 0) {
      return NextResponse.json({ error: "No trains available" }, { status: 404 });
    }

    const activeTrain = q
      ? trains.find(
          (t) =>
            t.trainNumber.toLowerCase().includes(q.toLowerCase()) ||
            t.name.toLowerCase().includes(q.toLowerCase()) ||
            t.sourceStation.toLowerCase().includes(q.toLowerCase()) ||
            t.destStation.toLowerCase().includes(q.toLowerCase())
        ) || trains[0]
      : trains[0];

    const tracking = buildLiveTrainStatus(activeTrain);

    return NextResponse.json(
      {
        tracking,
        allTrains: trains.map((t) => ({
          id: t.id,
          trainNumber: t.trainNumber,
          name: t.name,
          sourceStation: t.sourceStation,
          destStation: t.destStation,
        })),
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("Track train error:", err);
    return NextResponse.json(
      { error: "Failed to fetch live train status" },
      { status: 500 }
    );
  }
}
