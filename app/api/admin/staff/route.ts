import { NextResponse } from "next/server";
import { likePattern, requireSession, route } from "@/lib/api";
import { getSql } from "@/lib/db";

/* -------------------------------------------------------------------------- */
/*            GET /api/admin/staff?q=  (staff list for limit management)        */
/* -------------------------------------------------------------------------- */

export const GET = route(async (req) => {
  await requireSession("admin");
  const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 60) ?? "";
  const like = likePattern(q);
  const rows = await getSql()`
    SELECT s.id, s.name, s.code, s.department, s.guest_limit, s.checked_in, s.access_token,
           (SELECT count(*) FROM guests g
             WHERE g.staff_id = s.id AND g.status = 'active' AND g.kind = 'guest')::int AS guest_count,
           (SELECT count(*) FROM guests g
             WHERE g.staff_id = s.id AND g.status = 'active' AND g.kind = 'child')::int AS child_count
    FROM staff s
    WHERE ${q === ""} OR s.name ILIKE ${like} OR s.code ILIKE ${like} OR s.department ILIKE ${like}
    ORDER BY s.name
    LIMIT 200`;
  return NextResponse.json(rows);
});
