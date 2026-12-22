/** In-process fixed window limiter. Replace with a shared store for multi-instance production. */
const g = globalThis as { __rl?: Map<string, { n: number; reset: number }> };
const buckets = (g.__rl ??= new Map());
export function rateLimit(key: string, max: number, windowMs: number, now = Date.now()): boolean {
  const b = buckets.get(key);
  if (!b || b.reset <= now) { buckets.set(key, { n: 1, reset: now + windowMs }); return true; }
  b.n++;
  return b.n <= max;
}
export const resetRateLimits = () => buckets.clear();
