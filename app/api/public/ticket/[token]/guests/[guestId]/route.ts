import { NextResponse } from "next/server";
import { ApiError, parseId, route } from "@/lib/api";
import { guestChangesLocked, removePerson } from "@/lib/guests";
import { getStaffByToken } from "@/lib/tickets";

/* -------------------------------------------------------------------------- */
/*  DELETE /api/public/ticket/[token]/guests/[guestId]  (remove own guest/child) */
/* -------------------------------------------------------------------------- */

export const DELETE = route(async (_req, ctx) => {
  const { token } = (await ctx.params) as { token: string };
  const staff = await getStaffByToken(token);
  if (!staff) throw new ApiError(404, "This ticket link is not valid.");
  const guestId = await parseId(ctx, "guestId");

  if (await guestChangesLocked()) {
    throw new ApiError(403, "Guest registration has closed. Please speak to the event team.", { code: "LOCKED" });
  }

  // staff.id scopes the update, so a token can only remove its own people.
  const result = await removePerson(guestId, `self:${staff.code}`, undefined, staff.id);
  if (result.ok) return NextResponse.json({ code: result.code });
  if (result.reason === "NOT_FOUND") throw new ApiError(404, "Guest not found");
  if (result.reason === "ALREADY_REMOVED") throw new ApiError(409, "Already removed");
  throw new ApiError(409, "They've already checked in at the gate, so they can't be removed.");
});
