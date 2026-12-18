import { prisma, getResolvedDatabaseUrl } from "./prisma";

let cachedStatus: { available: boolean; checkedAt: number } | null = null;

/**
 * Checks whether PostgreSQL is reachable AND migrated + seeded (User table > 0).
 * Supports DATABASE_URL, POSTGRES_URL, DATABASE_URL_POOLED, and PRISMA_DATABASE_URL.
 * Falls back to Demo Mode automatically if unconfigured, unreachable, or unseeded.
 */
export async function isPostgresAvailable(): Promise<boolean> {
  if (process.env.VELORAIL_DEMO_MODE === "true") {
    return false;
  }

  const dbUrl = getResolvedDatabaseUrl();
  if (!dbUrl) {
    return false;
  }

  try {
    const parsed = new URL(dbUrl);
    const host = parsed.hostname || "127.0.0.1";
    if (process.env.VERCEL && (host === "localhost" || host === "127.0.0.1")) {
      return false;
    }
  } catch {
    return false;
  }

  const now = Date.now();
  if (cachedStatus && now - cachedStatus.checkedAt < 15_000) {
    return cachedStatus.available;
  }

  const available = await Promise.race<boolean>([
    prisma.user
      .count()
      .then((count) => count > 0)
      .catch(() => false),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 1500)),
  ]);

  cachedStatus = { available, checkedAt: now };
  return available;
}
