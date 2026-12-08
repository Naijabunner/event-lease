import { SignJWT, jwtVerify } from "jose";

/* -------------------------------------------------------------------------- */
/*                 Session token (edge-safe: used by middleware)               */
/* -------------------------------------------------------------------------- */

export type Role = "desk" | "admin";
export type Session = { operator: string; role: Role };

export const SESSION_COOKIE = "session";
export const SESSION_HOURS = 12;

function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be set and at least 32 characters long");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(session: Session) {
  return new SignJWT(session)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(key());
}

export async function verifySession(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    if (typeof payload.operator !== "string") return null;
    if (payload.role !== "desk" && payload.role !== "admin") return null;
    return { operator: payload.operator, role: payload.role };
  } catch {
    return null;
  }
}
