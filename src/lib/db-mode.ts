import { prisma } from "./prisma";

let cachedStatus: { available: boolean; checkedAt: number } | null = null;

/**
 * Checks whether PostgreSQL is reachable AND migrated (User table exists).
 * Falls back to Demo Mode automatically if DATABASE_URL is missing,
 * unreachable, or unmigrated (e.g. fresh Vercel deployment).
 */
export async function isPostgresAvailable(): Promise<boolean> {
  if (process.env.VELORAIL_DEMO_MODE === "true") {
    return false;
  }

  const dbUrl = process.env.DATABASE_URL;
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
