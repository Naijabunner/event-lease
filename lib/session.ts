import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_HOURS, signSession, verifySession, type Session } from "./auth";

/* -------------------------------------------------------------------------- */
/*                       Cookie helpers (server components / routes)           */
/* -------------------------------------------------------------------------- */

export async function createSession(session: Session) {
  const token = await signSession(session);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 60 * 60,
  });
}

export async function getSession() {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value);
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
