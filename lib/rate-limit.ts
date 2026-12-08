import "server-only";

/* -------------------------------------------------------------------------- */
/*                         Login attempt rate limiter                          */
/* -------------------------------------------------------------------------- */
// In-memory, per server instance. On Vercel each warm function keeps its own
// counter, which is enough to stop PIN guessing from a single desk/browser.
// For a stricter global limit, back this with a table or Upstash Redis.

const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES = 5;
const failures = new Map<string, { count: number; resetAt: number }>();

export function isLimited(key: string) {
  const entry = failures.get(key);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    failures.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

export function recordFailure(key: string) {
  const now = Date.now();
  const entry = failures.get(key);
  if (!entry || now > entry.resetAt) failures.set(key, { count: 1, resetAt: now + WINDOW_MS });
  else entry.count += 1;
}

export function clearFailures(key: string) {
  failures.delete(key);
}

export function retryAfterSeconds(key: string) {
  const entry = failures.get(key);
  return entry ? Math.max(1, Math.ceil((entry.resetAt - Date.now()) / 1000)) : 0;
}
