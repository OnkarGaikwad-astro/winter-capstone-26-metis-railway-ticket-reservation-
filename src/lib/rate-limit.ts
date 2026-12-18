const globalForRateLimit = globalThis as unknown as {
  __velorailRateLimit?: Map<string, number[]>;
};

const buckets =
  globalForRateLimit.__velorailRateLimit ?? new Map<string, number[]>();
if (!globalForRateLimit.__velorailRateLimit) {
  globalForRateLimit.__velorailRateLimit = buckets;
}

/**
 * Sliding-window in-memory rate limiter.
 * Returns { allowed: true } or { allowed: false, retryAfterSeconds }.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps = (buckets.get(key) || []).filter((t) => t > cutoff);

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    buckets.set(key, timestamps);
    return { allowed: false, retryAfterSeconds };
  }

  timestamps.push(now);
  buckets.set(key, timestamps);
  return { allowed: true, retryAfterSeconds: 0 };
}
