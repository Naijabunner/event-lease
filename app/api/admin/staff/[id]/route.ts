import { NextResponse } from "next/server";
import { ApiError, parseBody, parseId, requireSession, route } from "@/lib/api";
import { getSql } from "@/lib/db";
import { StaffPatchBody } from "@/lib/validation";

/* -------------------------------------------------------------------------- */
/*    PATCH /api/admin/staff/[id]  (change guest limit, or reset ticket link)   */
/* -------------------------------------------------------------------------- */

export const PATCH = route(async (req, ctx) => {
  const session = await requireSession("admin");
  const id = await parseId(ctx);
  const body = await parseBody(req, StaffPatchBody);

  if ("reset_token" in body) {
    // Old link stops working immediately; guest/child passes are unaffected.
    const rows = await getSql()`
      WITH u AS (
        UPDATE staff SET access_token = replace(gen_random_uuid()::text, '-', '')
        WHERE id = ${id}
        RETURNING id, code, access_token
      ), a AS (
        INSERT INTO audit_log (action, target_code, operator, note)
        SELECT 'ticket_link_reset', code, ${session.operator}, 'old link revoked' FROM u
      )
      SELECT * FROM u`;
    if (rows.length === 0) throw new ApiError(404, "Staff member not found");
    return NextResponse.json(rows[0]);
  }

  const { guest_limit } = body;
  const rows = await getSql()`
    WITH u AS (
      UPDATE staff s SET guest_limit = ${guest_limit}
      FROM staff prev
      WHERE s.id = ${id} AND prev.id = s.id
      RETURNING s.id, s.code, s.guest_limit, prev.guest_limit AS was
    ), a AS (
      INSERT INTO audit_log (action, target_code, operator, note)
      SELECT 'limit_changed', code, ${session.operator}, 'guest limit ' || was || ' → ' || guest_limit
      FROM u
    )
    SELECT id, code, guest_limit FROM u`;
  if (rows.length === 0) throw new ApiError(404, "Staff member not found");
  return NextResponse.json(rows[0]);
});
