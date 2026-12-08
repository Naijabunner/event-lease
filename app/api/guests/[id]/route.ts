import { NextResponse } from "next/server";
import { ApiError, parseBody, parseId, requireSession, route } from "@/lib/api";
import { getSql } from "@/lib/db";
import { PatchGuestBody } from "@/lib/validation";
import { guestChangesLocked, removePerson } from "@/lib/guests";

/* -------------------------------------------------------------------------- */
/*          PATCH /api/guests/[id]  (soft-remove, or edit name/phone)           */
/* -------------------------------------------------------------------------- */

export const PATCH = route(async (req, ctx) => {
  const session = await requireSession();
  const id = await parseId(ctx);
  const body = await parseBody(req, PatchGuestBody);
  const sql = getSql();

  if (session.role !== "admin" && (await guestChangesLocked())) {
    throw new ApiError(403, "The guest list is locked. Ask an admin to make this change.", {
      code: "LOCKED",
    });
  }

  if (body.action === "remove") {
    // Soft delete keeps history; codes are never reused because the counters never go down.
    const result = await removePerson(id, session.operator, body.reason);
    if (result.ok) return NextResponse.json({ id, code: result.code, status: "removed" });
    if (result.reason === "NOT_FOUND") throw new ApiError(404, "Guest not found");
    if (result.reason === "ALREADY_REMOVED") throw new ApiError(409, "Already removed");
    throw new ApiError(409, "Undo this check-in before removing them");
  }

  const rows = await sql`
    WITH u AS (
      UPDATE guests SET name = ${body.name}, phone = ${body.phone || null}
      WHERE id = ${id} AND status = 'active'
      RETURNING id, code, name, phone
    ), a AS (
      INSERT INTO audit_log (action, target_code, operator, note)
      SELECT 'guest_edited', code, ${session.operator}, 'name: ' || name FROM u
    )
    SELECT * FROM u`;
  if (rows.length === 0) throw new ApiError(404, "Active guest not found");
  return NextResponse.json(rows[0]);
});
