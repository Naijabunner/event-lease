import { NextResponse } from "next/server";
import { ApiError, parseBody, parseId, requireSession, route } from "@/lib/api";
import { addPerson, guestChangesLocked } from "@/lib/guests";
import { AddPersonInput } from "@/lib/validation";

/* -------------------------------------------------------------------------- */
/*     POST /api/staff/[id]/guests  (desk: add guest or child + make code)      */
/* -------------------------------------------------------------------------- */

export const POST = route(async (req, ctx) => {
  const session = await requireSession();
  const id = await parseId(ctx);
  const body = await parseBody(req, AddPersonInput);
  const isAdmin = session.role === "admin";

  if (!isAdmin && (await guestChangesLocked())) {
    throw new ApiError(403, "The guest list is locked. Ask an admin to make this change.", { code: "LOCKED" });
  }

  const override = isAdmin && body.kind === "guest" && body.override === true;
  const result = await addPerson(id, body, session.operator, override);

  if (result.ok) return NextResponse.json(result.guest, { status: 201 });
  if (result.reason === "NOT_FOUND") throw new ApiError(404, "Staff member not found");
  throw new ApiError(409, `Guest limit reached (${result.used} of ${result.limit})`, {
    code: "LIMIT_REACHED",
    used: result.used,
    limit: result.limit,
    canOverride: isAdmin,
  });
});
