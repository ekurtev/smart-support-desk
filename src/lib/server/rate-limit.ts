import "server-only";

// Best-effort in-memory sliding window per server instance (state is lost on a cold start and
// not shared between instances). Production option: Vercel Firewall rate-limit rules on
// /api/tickets and /api/track (see README > Limitations).
const DEFAULT_WINDOW_MS = 10 * 60 * 1000;
const DEFAULT_LIMIT = 30;
const MAX_KEYS = 5_000;

type Bucket = { windowMs: number; times: number[] };
const buckets = new Map<string, Bucket>();

/**
 * Client IP as set by Vercel's edge (x-real-ip, else the first x-forwarded-for entry).
 * These headers are trustworthy only behind Vercel, which overwrites them; behind another proxy
 * a client could spoof them and must not be trusted without that proxy's own header.
 */
export function clientIp(headers: Headers): string {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}

export type RateLimitResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

/** Counts one hit for `key`. Default: 30 hits per 10 minutes. */
export function checkRateLimit(
  key: string,
  options: { limit?: number; windowMs?: number } = {},
  now = Date.now(),
): RateLimitResult {
  const limit = options.limit ?? DEFAULT_LIMIT;
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const recent = (buckets.get(key)?.times ?? []).filter((t) => now - t < windowMs);

  if (recent.length >= limit) {
    buckets.set(key, { windowMs, times: recent });
    const retryAfterSeconds = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  recent.push(now);
  buckets.set(key, { windowMs, times: recent });

  if (buckets.size > MAX_KEYS) {
    for (const [k, b] of buckets) {
      if (b.times.every((t) => now - t >= b.windowMs)) buckets.delete(k);
    }
  }
  return { allowed: true };
}
