import { NextResponse } from "next/server";
import { ApiError, parseBody, route } from "@/lib/api";
import { addPerson, guestChangesLocked } from "@/lib/guests";
import { getStaffByToken } from "@/lib/tickets";
import { AddPersonBody } from "@/lib/validation";

/* -------------------------------------------------------------------------- */
/*   POST /api/public/ticket/[token]/guests  (staff adds their own guest/child) */
/* -------------------------------------------------------------------------- */
// No session: the 128-bit token in the URL is the credential. Staff can never
// override the guest limit; children are uncapped by design.

export const POST = route(async (req, ctx) => {
  const { token } = (await ctx.params) as { token: string };
  const staff = await getStaffByToken(token);
  if (!staff) throw new ApiError(404, "This ticket link is not valid. Ask an admin for a new one.");

  const body = await parseBody(req, AddPersonBody);
  if (await guestChangesLocked()) {
    throw new ApiError(403, "Guest registration has closed. Please speak to the event team.", { code: "LOCKED" });
  }

  const person = body.kind === "guest" ? { kind: "guest" as const, name: body.name, phone: body.phone } : body;
  const result = await addPerson(staff.id, person, `self:${staff.code}`);

  if (result.ok) return NextResponse.json(result.guest, { status: 201 });
  if (result.reason === "NOT_FOUND") throw new ApiError(404, "Ticket not found");
  throw new ApiError(409, `You've used all ${result.limit} guest slots. Children under 16 can still be added.`, {
    code: "LIMIT_REACHED",
  });
});
