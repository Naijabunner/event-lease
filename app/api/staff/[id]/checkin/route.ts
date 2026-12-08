import { NextResponse } from "next/server";
import { ApiError, parseBody, parseId, requireSession, route } from "@/lib/api";
import { getSql } from "@/lib/db";
import { UndoBody } from "@/lib/validation";

/* -------------------------------------------------------------------------- */
/*            POST = check in staff · DELETE = undo check-in (logged)          */
/* -------------------------------------------------------------------------- */

export const POST = route(async (_req, ctx) => {
  const session = await requireSession();
  const id = await parseId(ctx);
  const sql = getSql();

  // Conditional update: if two desks tap at once, only one row matches checked_in = FALSE.
  // The audit insert is part of the same statement, so it cannot be skipped.
  const rows = await sql`
    WITH u AS (
      UPDATE staff
      SET checked_in = TRUE, checked_in_at = now(), checked_in_by = ${session.operator}
      WHERE id = ${id} AND checked_in = FALSE
      RETURNING id, name, code, checked_in_at, checked_in_by
    ), a AS (
      INSERT INTO audit_log (action, target_code, operator)
      SELECT 'staff_checkin', code, ${session.operator} FROM u
    )
    SELECT * FROM u`;

  if (rows.length === 0) {
    const [existing] = await sql`
      SELECT name, code, checked_in_at, checked_in_by FROM staff WHERE id = ${id}`;
    if (!existing) throw new ApiError(404, "Staff member not found");
    throw new ApiError(409, "Already checked in", { code: "ALREADY_CHECKED_IN", ...existing });
  }
  return NextResponse.json(rows[0]);
});

export const DELETE = route(async (req, ctx) => {
  const session = await requireSession();
  const id = await parseId(ctx);
  const { reason } = await parseBody(req, UndoBody);
  const sql = getSql();

  // Self-join on `prev` captures who did the original check-in for the audit note.
  const rows = await sql`
    WITH u AS (
      UPDATE staff s
      SET checked_in = FALSE, checked_in_at = NULL, checked_in_by = NULL
      FROM staff prev
      WHERE s.id = ${id} AND prev.id = s.id AND s.checked_in = TRUE
      RETURNING s.id, s.code, prev.checked_in_by AS was_by, prev.checked_in_at AS was_at
    ), a AS (
      INSERT INTO audit_log (action, target_code, operator, note)
      SELECT 'undo_staff_checkin', code, ${session.operator},
             concat_ws(' · ', 'was checked in by ' || was_by, ${reason ?? null}::text)
      FROM u
    )
    SELECT id, code FROM u`;

  if (rows.length === 0) throw new ApiError(409, "This person is not checked in");
  return NextResponse.json(rows[0]);
});
