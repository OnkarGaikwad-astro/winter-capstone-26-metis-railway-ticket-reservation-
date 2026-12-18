import net from "node:net";

let cachedStatus: { available: boolean; checkedAt: number } | null = null;

export async function isPostgresAvailable(): Promise<boolean> {
  if (process.env.VELORAIL_DEMO_MODE === "true") {
    return false;
  }

  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    return false;
  }

  let host = "127.0.0.1";
  let port = 5432;
  try {
    const parsed = new URL(dbUrl);
    host = parsed.hostname || "127.0.0.1";
    port = parsed.port ? Number(parsed.port) : 5432;
  } catch {
    return false;
  }

  // On Vercel serverless, localhost Postgres does not exist
  if (process.env.VERCEL && (host === "localhost" || host === "127.0.0.1")) {
    return false;
  }

  const now = Date.now();
  if (cachedStatus && now - cachedStatus.checkedAt < 10_000) {
    return cachedStatus.available;
  }

  const available = await new Promise<boolean>((resolve) => {
    const socket = net.createConnection({ host, port });
    const timer = setTimeout(() => {
      socket.destroy();
      resolve(false);
    }, 350);

    socket.once("connect", () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(true);
    });

    socket.once("error", () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(false);
    });
  });

  cachedStatus = { available, checkedAt: now };
  return available;
}
