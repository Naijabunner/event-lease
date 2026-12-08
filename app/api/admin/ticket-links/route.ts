import { requireSession, route } from "@/lib/api";
import { getSql } from "@/lib/db";
import { toCsv } from "@/lib/csv";

/* -------------------------------------------------------------------------- */
/*     GET /api/admin/ticket-links  (CSV of every staff member's private link)  */
/* -------------------------------------------------------------------------- */
// For mail-merge / WhatsApp broadcast. Treat the file as confidential: anyone with
// a link can manage that person's guests.

export const GET = route(async (req) => {
  const session = await requireSession("admin");
  const origin = process.env.PUBLIC_BASE_URL || new URL(req.url).origin;
  const sql = getSql();
  const rows = await sql`SELECT code, name, department, guest_limit, access_token FROM staff ORDER BY name`;
  await sql`INSERT INTO audit_log (action, operator, note)
            VALUES ('ticket_links_exported', ${session.operator}, ${`${rows.length} links`})`;

  const csv = toCsv([
    ["code", "name", "department", "guest_limit", "ticket_link"],
    ...rows.map((r) => [r.code, r.name, r.department, r.guest_limit, `${origin}/t/${r.access_token}`]),
  ]);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="staff-ticket-links.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
