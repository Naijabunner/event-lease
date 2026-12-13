import { NextResponse } from "next/server";
import { ApiError, likePattern, parseBody, requireSession, route } from "@/lib/api";
import { getSql } from "@/lib/db";
import { AddStaffBody } from "@/lib/validation";

/* -------------------------------------------------------------------------- */
/*   GET /api/admin/staff?q=  (staff list) · POST (add one staff member)        */
/* -------------------------------------------------------------------------- */

export const GET = route(async (req) => {
  await requireSession("admin");
  const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 60) ?? "";
  const like = likePattern(q);
  const rows = await getSql()`
    SELECT s.id, s.name, s.code, s.guest_limit, s.checked_in, s.access_token,
           (SELECT count(*) FROM guests g
             WHERE g.staff_id = s.id AND g.status = 'active' AND g.kind = 'guest')::int AS guest_count,
           (SELECT count(*) FROM guests g
             WHERE g.staff_id = s.id AND g.status = 'active' AND g.kind = 'child')::int AS child_count
    FROM staff s
    WHERE ${q === ""} OR s.name ILIKE ${like} OR s.code ILIKE ${like}
    ORDER BY s.name
    LIMIT 200`;
  return NextResponse.json(rows);
});

export const POST = route(async (req) => {
  const session = await requireSession("admin");
  const { name, code, guest_limit } = await parseBody(req, AddStaffBody);
  const sql = getSql();

  // ON CONFLICT DO NOTHING: an existing code returns no row instead of overwriting anyone.
  const rows = await sql`
    WITH ins AS (
      INSERT INTO staff (name, code, guest_limit)
      VALUES (${name}, ${code},
              COALESCE(${guest_limit ?? null}::int, (SELECT default_guest_limit FROM settings WHERE id = 1), 2))
      ON CONFLICT (code) DO NOTHING
      RETURNING id, name, code, guest_limit, checked_in, access_token
    ), a AS (
      INSERT INTO audit_log (action, target_code, operator, note)
      SELECT 'staff_added', code, ${session.operator}, name || ' · guest limit ' || guest_limit FROM ins
    )
    SELECT *, 0 AS guest_count, 0 AS child_count FROM ins`;

  if (rows.length === 0) {
    const [existing] = await sql`SELECT name FROM staff WHERE code = ${code}`;
    throw new ApiError(409, `Code ${code} is already used by ${existing?.name ?? "another staff member"}`, {
      code: "CODE_TAKEN",
    });
  }
  return NextResponse.json(rows[0], { status: 201 });
});
