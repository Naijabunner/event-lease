import { NextResponse } from "next/server";
import { likePattern, requireSession, route } from "@/lib/api";
import { getSql } from "@/lib/db";
import type { GuestResult, SearchResult, StaffResult } from "@/lib/types";

/* -------------------------------------------------------------------------- */
/*                  GET /api/search?q=  (name or code, partial match)          */
/* -------------------------------------------------------------------------- */

export const GET = route(async (req) => {
  await requireSession();
  const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 60) ?? "";
  if (q.length < 2) return NextResponse.json([]);

  const like = likePattern(q);
  const prefix = `${q.replace(/[\\%_]/g, "\\$&")}%`;
  const exact = q.toUpperCase();
  const sql = getSql();

  const [staff, guests] = (await Promise.all([
    sql`
      SELECT id, name, code, department, checked_in, guest_limit,
             (SELECT count(*) FROM guests g
               WHERE g.staff_id = staff.id AND g.status = 'active' AND g.kind = 'guest')::int AS guest_count,
             (SELECT count(*) FROM guests g
               WHERE g.staff_id = staff.id AND g.status = 'active' AND g.kind = 'child')::int AS child_count,
             'staff' AS type
      FROM staff
      WHERE name ILIKE ${like} OR code ILIKE ${like}
      ORDER BY (code = ${exact}) DESC, (name ILIKE ${prefix}) DESC, name
      LIMIT 15`,
    sql`
      SELECT g.id, g.kind, g.age, g.name, g.code, g.checked_in, s.id AS staff_id,
             s.name AS host_name, s.code AS host_code, s.department AS host_department,
             'guest' AS type
      FROM guests g JOIN staff s ON s.id = g.staff_id
      WHERE g.status = 'active'
        AND (g.code ILIKE ${like} OR g.name ILIKE ${like})
      ORDER BY (g.code = ${exact}) DESC, g.code
      LIMIT 15`,
  ])) as [StaffResult[], GuestResult[]];

  // An exact code hit (e.g. "OAT-01") always comes first so the desk can act on it immediately.
  const results: SearchResult[] = [...staff, ...guests].sort(
    (a, b) => Number(b.code === exact) - Number(a.code === exact),
  );
  return NextResponse.json(results);
});
