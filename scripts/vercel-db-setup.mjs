import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

function isDirectPostgresUrl(url) {
  return Boolean(
    url && (url.startsWith("postgres://") || url.startsWith("postgresql://"))
  );
}

const resolvedUrl = [
  process.env.DATABASE_URL,
  process.env.DATABASE_URL_POOLED,
  process.env.POSTGRES_URL,
  process.env.PRISMA_DATABASE_URL,
].find(isDirectPostgresUrl);

async function main() {
  if (!resolvedUrl) {
    console.log("[vercel-db-setup] No direct postgres:// URL found. Skipping db push & seed.");
    return;
  }

  let host = "127.0.0.1";
  try {
    host = new URL(resolvedUrl).hostname;
  } catch {
    return;
  }

  if (host === "localhost" || host === "127.0.0.1") {
    console.log("[vercel-db-setup] Localhost DB URL detected. Skipping automatic remote setup.");
    return;
  }

  const env = { ...process.env, DATABASE_URL: resolvedUrl };

  console.log("[vercel-db-setup] Syncing Prisma schema to remote PostgreSQL...");
  execSync("npx prisma db push --skip-generate", { stdio: "inherit", env });

  const prisma = new PrismaClient({ datasources: { db: { url: resolvedUrl } } });
  try {
    const [userCount, trainCount] = await Promise.all([
      prisma.user.count(),
      prisma.train.count(),
    ]);
    if (userCount === 0 || trainCount < 10) {
      console.log(
        `[vercel-db-setup] Seeding VeloRail data (users=${userCount}, trains=${trainCount})...`
      );
      execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env });
    } else {
      console.log(
        `[vercel-db-setup] Database already has ${userCount} users and ${trainCount} trains. Skipping seed.`
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("[vercel-db-setup] Warning: DB setup failed during build:", err);
  // Do not crash build if remote DB is temporarily unreachable
});
