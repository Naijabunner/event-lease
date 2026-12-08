import { NextResponse } from "next/server";
import { ApiError, parseBody, parseId, requireSession, route } from "@/lib/api";
import { getSql } from "@/lib/db";
import { CheckinBody, UndoBody } from "@/lib/validation";

/* -------------------------------------------------------------------------- */
/*            POST = check in guest · DELETE = undo check-in (logged)          */
/* -------------------------------------------------------------------------- */
// Rule: a guest cannot check in before their host. Admins may override (logged).

export const POST = route(async (req, ctx) => {
  const session = await requireSession();
  const id = await parseId(ctx);
  const body = await parseBody(req, CheckinBody);
  const override = session.role === "admin" && body.override === true;
  const sql = getSql();

  const rows = await sql`
    WITH u AS (
      UPDATE guests g
      SET checked_in = TRUE, checked_in_at = now(), checked_in_by = ${session.operator}
      FROM staff s
      WHERE g.id = ${id} AND s.id = g.staff_id
        AND g.status = 'active' AND g.checked_in = FALSE
        AND (s.checked_in OR ${override}::boolean)
      RETURNING g.id, g.code, g.name, g.checked_in_at, g.checked_in_by, s.checked_in AS host_in
    ), a AS (
      INSERT INTO audit_log (action, target_code, operator, note)
      SELECT CASE WHEN host_in THEN 'guest_checkin' ELSE 'override_guest_before_host' END,
             code, ${session.operator},
             CASE WHEN host_in THEN NULL ELSE 'Admin override: guest checked in before host' END
      FROM u
    )
    SELECT id, code, name, checked_in_at, checked_in_by FROM u`;

  if (rows.length > 0) return NextResponse.json(rows[0]);

  // Work out why nothing changed so the desk gets a precise message.
  const [g] = await sql`
    SELECT g.status, g.checked_in, g.checked_in_at, g.checked_in_by,
           s.id AS staff_id, s.name AS host_name, s.code AS host_code, s.checked_in AS host_in
    FROM guests g JOIN staff s ON s.id = g.staff_id WHERE g.id = ${id}`;
  if (!g) throw new ApiError(404, "Guest not found");
  if (g.status === "removed") throw new ApiError(409, "This guest was removed from the list");
  if (g.checked_in) {
    throw new ApiError(409, "Already checked in", {
      code: "ALREADY_CHECKED_IN",
      checked_in_at: g.checked_in_at,
      checked_in_by: g.checked_in_by,
    });
  }
  throw new ApiError(409, `${g.host_name} (${g.host_code}) has not checked in yet`, {
    code: "HOST_NOT_CHECKED_IN",
    staff_id: g.staff_id,
    canOverride: session.role === "admin",
  });
});

export const DELETE = route(async (req, ctx) => {
  const session = await requireSession();
  const id = await parseId(ctx);
  const { reason } = await parseBody(req, UndoBody);
  const sql = getSql();

  const rows = await sql`
    WITH u AS (
      UPDATE guests g
      SET checked_in = FALSE, checked_in_at = NULL, checked_in_by = NULL
      FROM guests prev
      WHERE g.id = ${id} AND prev.id = g.id AND g.checked_in = TRUE
      RETURNING g.id, g.code, prev.checked_in_by AS was_by
    ), a AS (
      INSERT INTO audit_log (action, target_code, operator, note)
      SELECT 'undo_guest_checkin', code, ${session.operator},
             concat_ws(' · ', 'was checked in by ' || was_by, ${reason ?? null}::text)
      FROM u
    )
    SELECT id, code FROM u`;

  if (rows.length === 0) throw new ApiError(409, "This guest is not checked in");
  return NextResponse.json(rows[0]);
});
