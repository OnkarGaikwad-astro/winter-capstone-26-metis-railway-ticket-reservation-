import net from "node:net";

let cachedStatus: { available: boolean; checkedAt: number } | null = null;

export async function isPostgresAvailable(): Promise<boolean> {
  if (process.env.VELORAIL_DEMO_MODE === "true") {
    return false;
  }

  const now = Date.now();
  if (cachedStatus && now - cachedStatus.checkedAt < 10_000) {
    return cachedStatus.available;
  }

  const available = await new Promise<boolean>((resolve) => {
    const socket = net.createConnection({ host: "127.0.0.1", port: 5432 });
    const timer = setTimeout(() => {
      socket.destroy();
      resolve(false);
    }, 300);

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
