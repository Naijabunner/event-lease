import { NextResponse } from "next/server";
import { ApiError, parseId, requireSession, route } from "@/lib/api";
import { getSql } from "@/lib/db";
import type { StaffDetail } from "@/lib/types";

/* -------------------------------------------------------------------------- */
/*                 GET /api/staff/[id]  (staff + guests for detail page)        */
/* -------------------------------------------------------------------------- */

export const GET = route(async (_req, ctx) => {
  await requireSession();
  const id = await parseId(ctx);
  const sql = getSql();

  const [staffRows, guests, settings] = await Promise.all([
    sql`SELECT id, name, code, department, guest_limit, guest_counter,
               checked_in, checked_in_at, checked_in_by
        FROM staff WHERE id = ${id}`,
    sql`SELECT id, kind, age, code, name, phone, status, checked_in, checked_in_at, checked_in_by,
               created_by, created_at
        FROM guests WHERE staff_id = ${id} ORDER BY id`,
    sql`SELECT guest_changes_locked FROM settings WHERE id = 1`,
  ]);
  if (staffRows.length === 0) throw new ApiError(404, "Staff member not found");

  const body: StaffDetail = {
    staff: staffRows[0] as StaffDetail["staff"],
    guests: guests as StaffDetail["guests"],
    locked: Boolean(settings[0]?.guest_changes_locked),
  };
  return NextResponse.json(body);
});
