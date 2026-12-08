import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { ApiError, parseBody, route } from "@/lib/api";
import { getSql } from "@/lib/db";
import { createSession } from "@/lib/session";
import { clearFailures, isLimited, recordFailure, retryAfterSeconds } from "@/lib/rate-limit";
import { LoginBody } from "@/lib/validation";
import type { Role } from "@/lib/auth";

/* -------------------------------------------------------------------------- */
/*                         POST /api/auth/login (PIN sign-in)                  */
/* -------------------------------------------------------------------------- */

function pinMatches(input: string, expected: string | undefined) {
  if (!expected) return false;
  // Compare fixed-length digests so the comparison time does not leak the PIN.
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export const POST = route(async (req) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (isLimited(ip)) {
    const wait = retryAfterSeconds(ip);
    throw new ApiError(429, `Too many wrong PINs. Try again in ${Math.ceil(wait / 60)} min.`);
  }

  const { operator, pin } = await parseBody(req, LoginBody);
  const { DESK_PIN, ADMIN_PIN } = process.env;
  if (!DESK_PIN || !ADMIN_PIN || DESK_PIN === ADMIN_PIN) {
    throw new Error("DESK_PIN and ADMIN_PIN must both be set and must be different");
  }

  let role: Role | null = null;
  if (pinMatches(pin, ADMIN_PIN)) role = "admin";
  else if (pinMatches(pin, DESK_PIN)) role = "desk";

  const sql = getSql();
  if (!role) {
    recordFailure(ip);
    await sql`INSERT INTO audit_log (action, operator, note)
              VALUES ('login_failed', ${operator}, ${`from ${ip}`})`;
    throw new ApiError(401, "Wrong PIN");
  }

  // Write the audit row first: if the database is unavailable, no session cookie is issued.
  await sql`INSERT INTO audit_log (action, operator, note)
            VALUES ('login', ${operator}, ${`${role} session`})`;
  clearFailures(ip);
  await createSession({ operator, role });
  return NextResponse.json({ operator, role });
});
