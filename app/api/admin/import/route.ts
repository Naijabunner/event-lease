import { NextResponse } from "next/server";
import { parseBody, requireSession, route, ApiError } from "@/lib/api";
import { getSql } from "@/lib/db";
import { ImportBody, ImportRow } from "@/lib/validation";

/* -------------------------------------------------------------------------- */
/*        POST /api/admin/import  (validate + preview, then commit=true)        */
/* -------------------------------------------------------------------------- */
// Rows are upserted by code. Existing check-ins and guest counters are never touched.

type Row = { line: number; name: string; code: string; department: string | null; guest_limit: number | null };
type PreviewRow = Row & { status: "new" | "update"; warning?: string };

export const POST = route(async (req) => {
  const session = await requireSession("admin");
  const { rows: raw, commit } = await parseBody(req, ImportBody);
  const sql = getSql();

  const errors: { line: number; message: string }[] = [];
  const valid: Row[] = [];
  const seen = new Map<string, number>();

  raw.forEach((r, i) => {
    const line = i + 2; // +1 for the header row, +1 for 1-based line numbers
    const parsed = ImportRow.safeParse(r);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      errors.push({ line, message: `${issue.path.join(".") || "row"}: ${issue.message}` });
      return;
    }
    const { code } = parsed.data;
    if (seen.has(code)) {
      errors.push({ line, message: `Duplicate code ${code} (also on line ${seen.get(code)})` });
      return;
    }
    seen.set(code, line);
    valid.push({ line, ...parsed.data, guest_limit: parsed.data.guest_limit ?? null });
  });

  const codes = valid.map((r) => r.code);
  const existing = codes.length
    ? ((await sql`SELECT code, name FROM staff WHERE code = ANY(${codes}::text[])`) as {
        code: string;
        name: string;
      }[])
    : [];
  const existingByCode = new Map(existing.map((e) => [e.code, e.name]));

  const preview: PreviewRow[] = valid.map((r) => {
    const current = existingByCode.get(r.code);
    if (current === undefined) return { ...r, status: "new" };
    const warning =
      current.toLowerCase() !== r.name.toLowerCase()
        ? `Code ${r.code} already belongs to "${current}" and will be renamed`
        : undefined;
    return { ...r, status: "update", warning };
  });

  const summary = {
    total: raw.length,
    newCount: preview.filter((r) => r.status === "new").length,
    updateCount: preview.filter((r) => r.status === "update").length,
    errorCount: errors.length,
  };

  if (!commit) return NextResponse.json({ summary, errors, preview });
  if (errors.length) throw new ApiError(400, "Fix the errors in the file before importing", { errors });

  await sql`
    WITH input AS (
      SELECT * FROM unnest(
        ${valid.map((r) => r.name)}::text[],
        ${codes}::text[],
        ${valid.map((r) => r.department)}::text[],
        ${valid.map((r) => r.guest_limit)}::int[]
      ) AS t(name, code, department, guest_limit)
    ), up AS (
      INSERT INTO staff (name, code, department, guest_limit)
      SELECT name, code, department,
             COALESCE(guest_limit, (SELECT default_guest_limit FROM settings WHERE id = 1), 2)
      FROM input
      ON CONFLICT (code) DO UPDATE
        SET name = EXCLUDED.name,
            department = EXCLUDED.department,
            guest_limit = COALESCE(
              (SELECT i.guest_limit FROM input i WHERE i.code = EXCLUDED.code),
              staff.guest_limit)
      RETURNING id
    )
    INSERT INTO audit_log (action, operator, note)
    SELECT 'staff_import', ${session.operator},
           ${`${summary.newCount} new, ${summary.updateCount} updated`}::text
    FROM (SELECT count(*) FROM up) c`;

  return NextResponse.json({ summary, committed: true });
});
