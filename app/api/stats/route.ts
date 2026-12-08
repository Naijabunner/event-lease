import { NextResponse } from "next/server";
import { requireSession, route } from "@/lib/api";
import { getSql } from "@/lib/db";

/* -------------------------------------------------------------------------- */
/*                         GET /api/stats  (live counters)                     */
/* -------------------------------------------------------------------------- */

export const GET = route(async () => {
  await requireSession();
  const [row] = await getSql()`
    SELECT
      (SELECT count(*) FROM staff)::int AS staff_total,
      (SELECT count(*) FROM staff WHERE checked_in)::int AS staff_in,
      (SELECT count(*) FROM guests WHERE status = 'active' AND kind = 'guest')::int AS guests_total,
      (SELECT count(*) FROM guests WHERE status = 'active' AND kind = 'guest' AND checked_in)::int AS guests_in,
      (SELECT count(*) FROM guests WHERE status = 'active' AND kind = 'child')::int AS children_total,
      (SELECT count(*) FROM guests WHERE status = 'active' AND kind = 'child' AND checked_in)::int AS children_in`;
  return NextResponse.json(row, { headers: { "Cache-Control": "no-store" } });
});
