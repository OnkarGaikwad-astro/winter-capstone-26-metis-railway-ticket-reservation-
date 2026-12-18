import { NextResponse } from "next/server";
import { isPostgresAvailable } from "@/lib/db-mode";
import { prisma, getResolvedDatabaseUrl } from "@/lib/prisma";

export async function GET() {
  const hasUrl = Boolean(getResolvedDatabaseUrl());
  const pgActive = await isPostgresAvailable();

  if (!pgActive) {
    return NextResponse.json(
      {
        status: "ok",
        storage: "demo",
        hasPostgresUrl: hasUrl,
        note: hasUrl
          ? "PostgreSQL URL found, but tables are not migrated/seeded yet (run prisma db push && prisma db seed)."
          : "No direct postgres:// URL configured; running in-memory demo store.",
      },
      { status: 200 }
    );
  }

  const [users, trains, bookings] = await Promise.all([
    prisma.user.count(),
    prisma.train.count(),
    prisma.booking.count(),
  ]);

  return NextResponse.json(
    {
      status: "ok",
      storage: "postgres",
      users,
      trains,
      bookings,
    },
    { status: 200 }
  );
}
