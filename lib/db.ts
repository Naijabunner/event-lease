import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

/* -------------------------------------------------------------------------- */
/*                               Neon HTTP client                              */
/* -------------------------------------------------------------------------- */
// Created lazily so `next build` works without DATABASE_URL. Every query uses the
// tagged-template form, which sends values as bound parameters (no SQL injection).

let client: NeonQueryFunction<false, false> | undefined;

export function getSql() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    client = neon(url);
  }
  return client;
}

/** Postgres error code for unique_violation. */
export const UNIQUE_VIOLATION = "23505";
