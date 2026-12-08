import { NextResponse } from "next/server";
import { likePattern, requireSession, route } from "@/lib/api";
import { getSql } from "@/lib/db";

/* -------------------------------------------------------------------------- */
/*    GET /api/admin/logs?operator=&code=&action=  (filterable audit trail)     */
/* -------------------------------------------------------------------------- */

export const GET = route(async (req) => {
  await requireSession("admin");
  const params = new URL(req.url).searchParams;
  const operator = params.get("operator")?.trim() ?? "";
  const code = params.get("code")?.trim() ?? "";
  const action = params.get("action")?.trim() ?? "";
  const sql = getSql();

  const [entries, actions, operators] = await Promise.all([
    sql`
      SELECT id, action, target_code, operator, note, created_at
      FROM audit_log
      WHERE (${operator === ""} OR operator = ${operator})
        AND (${action === ""} OR action = ${action})
        AND (${code === ""} OR target_code ILIKE ${likePattern(code)})
      ORDER BY id DESC
      LIMIT 500`,
    sql`SELECT DISTINCT action FROM audit_log ORDER BY action`,
    sql`SELECT DISTINCT operator FROM audit_log ORDER BY operator`,
  ]);

  return NextResponse.json({
    entries,
    actions: actions.map((r) => r.action),
    operators: operators.map((r) => r.operator),
  });
});
