import { requireSession, route } from "@/lib/api";
import { getSql } from "@/lib/db";
import { toCsv } from "@/lib/csv";

/* -------------------------------------------------------------------------- */
/*             GET /api/admin/export  (attendance CSV, staff + guests)          */
/* -------------------------------------------------------------------------- */

export const GET = route(async () => {
  const session = await requireSession("admin");
  const tz = process.env.EVENT_TIMEZONE || "Africa/Lagos";
  const sql = getSql();

  const rows = await sql`
    SELECT 'staff' AS type, s.code, s.name, NULL::int AS age, s.department, NULL AS host_code, NULL AS host_name,
           s.checked_in,
           to_char(s.checked_in_at AT TIME ZONE ${tz}, 'YYYY-MM-DD HH24:MI') AS checked_in_at,
           s.checked_in_by, s.code AS sort_key, 0 AS sort_order
    FROM staff s
    UNION ALL
    SELECT g.kind, g.code, g.name, g.age, s.department, s.code, s.name,
           g.checked_in,
           to_char(g.checked_in_at AT TIME ZONE ${tz}, 'YYYY-MM-DD HH24:MI'),
           g.checked_in_by, s.code, 1
    FROM guests g JOIN staff s ON s.id = g.staff_id
    WHERE g.status = 'active'
    ORDER BY sort_key, sort_order, code`;

  await sql`INSERT INTO audit_log (action, operator, note)
            VALUES ('export', ${session.operator}, ${`${rows.length} rows`})`;

  const csv = toCsv([
    ["type", "code", "name", "age", "department", "host_code", "host_name", "checked_in", "checked_in_at", "checked_in_by"],
    ...rows.map((r) => [
      r.type, r.code, r.name, r.age, r.department, r.host_code, r.host_name,
      r.checked_in ? "yes" : "no", r.checked_in_at, r.checked_in_by,
    ]),
  ]);

  const date = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="attendance-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
