import "server-only";
import { getSql } from "./db";
import type { Guest } from "./types";

/* -------------------------------------------------------------------------- */
/*   Adding / removing guests and children. Shared by the desk API and the      */
/*   staff self-service portal so the race-safe logic lives in one place.      */
/* -------------------------------------------------------------------------- */

export type NewPerson =
  | { kind: "guest"; name: string; phone?: string }
  | { kind: "child"; name: string; age: number };

export type AddResult =
  | { ok: true; guest: Guest }
  | { ok: false; reason: "NOT_FOUND" }
  | { ok: false; reason: "LIMIT_REACHED"; used: number; limit: number };

const RETURNING_COLS = `id, kind, code, name, phone, age, status, checked_in, checked_in_at,
  checked_in_by, created_by, created_at, access_token`;

/**
 * Guests: code = OAT-01, OAT-02 … and capped by staff.guest_limit (unless override).
 * Children (under 16): code = OAT-C01, OAT-C02 … and never capped.
 * Both counters only go up, so a removed person's code is never reissued.
 */
export async function addPerson(staffId: number, person: NewPerson, operator: string, override = false): Promise<AddResult> {
  const sql = getSql();

  // Statement 1 locks the staff row; statement 2 then runs with a fresh snapshot,
  // so it sees guests committed by any desk/phone that went first. That makes the
  // limit check race-proof, not just the code generation.
  const insert =
    person.kind === "guest"
      ? sql`
        WITH s AS (
          UPDATE staff
          SET guest_counter = guest_counter + 1
          WHERE id = ${staffId}
            AND (${override}::boolean OR
                 (SELECT count(*) FROM guests
                   WHERE staff_id = ${staffId} AND kind = 'guest' AND status = 'active') < guest_limit)
          RETURNING id, code, guest_counter,
                    (SELECT count(*) FROM guests
                      WHERE staff_id = ${staffId} AND kind = 'guest' AND status = 'active') >= guest_limit AS over_limit
        ), g AS (
          INSERT INTO guests (staff_id, kind, code, name, phone, created_by)
          SELECT id, 'guest',
                 code || '-' || lpad(guest_counter::text, greatest(2, length(guest_counter::text)), '0'),
                 ${person.name}, ${person.phone ?? null}, ${operator}
          FROM s
          RETURNING ${sql.unsafe(RETURNING_COLS)}
        ), a AS (
          INSERT INTO audit_log (action, target_code, operator, note)
          SELECT CASE WHEN s.over_limit THEN 'override_extra_guest' ELSE 'guest_added' END,
                 g.code, ${operator},
                 CASE WHEN s.over_limit THEN 'Admin override: guest added beyond limit' END
          FROM g, s
        )
        SELECT * FROM g`
      : sql`
        WITH s AS (
          UPDATE staff SET child_counter = child_counter + 1
          WHERE id = ${staffId}
          RETURNING id, code, child_counter
        ), g AS (
          INSERT INTO guests (staff_id, kind, code, name, age, created_by)
          SELECT id, 'child',
                 code || '-C' || lpad(child_counter::text, greatest(2, length(child_counter::text)), '0'),
                 ${person.name}, ${person.age}, ${operator}
          FROM s
          RETURNING ${sql.unsafe(RETURNING_COLS)}
        ), a AS (
          INSERT INTO audit_log (action, target_code, operator, note)
          SELECT 'child_added', code, ${operator}, 'age ' || age FROM g
        )
        SELECT * FROM g`;

  const [, rows] = await sql.transaction([sql`SELECT id FROM staff WHERE id = ${staffId} FOR UPDATE`, insert]);
  if (rows.length > 0) return { ok: true, guest: rows[0] as Guest };

  const [staff] = await sql`
    SELECT guest_limit,
           (SELECT count(*) FROM guests
             WHERE staff_id = ${staffId} AND kind = 'guest' AND status = 'active')::int AS used
    FROM staff WHERE id = ${staffId}`;
  if (!staff) return { ok: false, reason: "NOT_FOUND" };
  return { ok: false, reason: "LIMIT_REACHED", used: staff.used, limit: staff.guest_limit };
}

export type RemoveResult = { ok: true; code: string } | { ok: false; reason: "NOT_FOUND" | "ALREADY_REMOVED" | "CHECKED_IN" };

/** Soft delete (keeps history). `staffId` restricts removal to that host's people. */
export async function removePerson(guestId: number, operator: string, reason?: string, staffId?: number): Promise<RemoveResult> {
  const sql = getSql();
  const rows = await sql`
    WITH u AS (
      UPDATE guests SET status = 'removed'
      WHERE id = ${guestId} AND status = 'active' AND checked_in = FALSE
        AND (${staffId ?? null}::int IS NULL OR staff_id = ${staffId ?? null}::int)
      RETURNING id, code, kind
    ), a AS (
      INSERT INTO audit_log (action, target_code, operator, note)
      SELECT CASE WHEN kind = 'child' THEN 'child_removed' ELSE 'guest_removed' END,
             code, ${operator}, ${reason ?? null}::text
      FROM u
    )
    SELECT code FROM u`;
  if (rows.length > 0) return { ok: true, code: rows[0].code };

  const [g] = await sql`
    SELECT status, checked_in FROM guests
    WHERE id = ${guestId} AND (${staffId ?? null}::int IS NULL OR staff_id = ${staffId ?? null}::int)`;
  if (!g) return { ok: false, reason: "NOT_FOUND" };
  if (g.status === "removed") return { ok: false, reason: "ALREADY_REMOVED" };
  return { ok: false, reason: "CHECKED_IN" };
}

export async function guestChangesLocked() {
  const [row] = await getSql()`SELECT guest_changes_locked FROM settings WHERE id = 1`;
  return Boolean(row?.guest_changes_locked);
}
