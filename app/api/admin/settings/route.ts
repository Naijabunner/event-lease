import { NextResponse } from "next/server";
import { parseBody, requireSession, route } from "@/lib/api";
import { getSql } from "@/lib/db";
import { SettingsBody } from "@/lib/validation";

/* -------------------------------------------------------------------------- */
/*     GET / PATCH /api/admin/settings  (default limit + guest-list lock)       */
/* -------------------------------------------------------------------------- */

export const GET = route(async () => {
  await requireSession("admin");
  const [row] = await getSql()`
    SELECT default_guest_limit, guest_changes_locked FROM settings WHERE id = 1`;
  return NextResponse.json(row ?? { default_guest_limit: 2, guest_changes_locked: false });
});

export const PATCH = route(async (req) => {
  const session = await requireSession("admin");
  const body = await parseBody(req, SettingsBody);
  const sql = getSql();
  const op = session.operator;
  const queries = [];

  if (body.default_guest_limit !== undefined) {
    const limit = body.default_guest_limit;
    queries.push(sql`UPDATE settings SET default_guest_limit = ${limit} WHERE id = 1`);
    if (body.apply_to_all) queries.push(sql`UPDATE staff SET guest_limit = ${limit}`);
    queries.push(sql`
      INSERT INTO audit_log (action, operator, note)
      VALUES ('default_limit_changed', ${op},
              ${`default guest limit ${limit}${body.apply_to_all ? " (applied to all staff)" : ""}`})`);
  }
  if (body.guest_changes_locked !== undefined) {
    const locked = body.guest_changes_locked;
    queries.push(sql`UPDATE settings SET guest_changes_locked = ${locked} WHERE id = 1`);
    queries.push(sql`
      INSERT INTO audit_log (action, operator, note)
      VALUES (${locked ? "guest_list_locked" : "guest_list_unlocked"}, ${op}, NULL)`);
  }
  queries.push(sql`SELECT default_guest_limit, guest_changes_locked FROM settings WHERE id = 1`);

  const results = await sql.transaction(queries);
  return NextResponse.json(results[results.length - 1][0]);
});
