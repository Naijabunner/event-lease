import "server-only";
import { getSql } from "./db";
import { TicketToken } from "./validation";
import type { Guest } from "./types";

/* -------------------------------------------------------------------------- */
/*           Token lookups for the public staff portal and guest tickets        */
/* -------------------------------------------------------------------------- */

export type TicketStaff = {
  id: number;
  name: string;
  code: string;
  department: string | null;
  guest_limit: number;
  checked_in: boolean;
  checked_in_at: string | null;
};

export async function getStaffByToken(token: string) {
  if (!TicketToken.safeParse(token).success) return null;
  const [staff] = await getSql()`
    SELECT id, name, code, department, guest_limit, checked_in, checked_in_at
    FROM staff WHERE access_token = ${token}`;
  return (staff as TicketStaff | undefined) ?? null;
}

export async function getStaffTicket(token: string) {
  const staff = await getStaffByToken(token);
  if (!staff) return null;
  const sql = getSql();
  const [people, settings] = await Promise.all([
    sql`SELECT id, kind, age, code, name, phone, status, checked_in, checked_in_at, checked_in_by,
               created_by, created_at, access_token
        FROM guests WHERE staff_id = ${staff.id} AND status = 'active' ORDER BY id`,
    sql`SELECT guest_changes_locked FROM settings WHERE id = 1`,
  ]);
  return { staff, people: people as Guest[], locked: Boolean(settings[0]?.guest_changes_locked) };
}

export async function getGuestTicket(token: string) {
  if (!TicketToken.safeParse(token).success) return null;
  const [row] = await getSql()`
    SELECT g.kind, g.age, g.code, g.name, g.status, g.checked_in, g.checked_in_at,
           s.name AS host_name, s.code AS host_code, s.department AS host_department
    FROM guests g JOIN staff s ON s.id = g.staff_id
    WHERE g.access_token = ${token}`;
  return (
    (row as
      | {
          kind: "guest" | "child";
          age: number | null;
          code: string;
          name: string;
          status: "active" | "removed";
          checked_in: boolean;
          checked_in_at: string | null;
          host_name: string;
          host_code: string;
          host_department: string | null;
        }
      | undefined) ?? null
  );
}
