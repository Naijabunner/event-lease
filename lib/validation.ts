import { z } from "zod";

/* -------------------------------------------------------------------------- */
/*                            Shared request schemas                           */
/* -------------------------------------------------------------------------- */

const trimmed = (min: number, max: number) => z.string().trim().min(min).max(max);

export const LoginBody = z.object({
  operator: trimmed(2, 60),
  pin: z.string().regex(/^\d{4,12}$/, "PIN must be 4–12 digits"),
});

const phone = z
  .string()
  .trim()
  .max(30)
  .regex(/^[+\d\s()-]*$/, "Phone can only contain digits, spaces, + ( ) -")
  .optional()
  .transform((v) => (v ? v : undefined));

/** Guest (capped by guest_limit) or child under 16 (uncapped). `kind` defaults to guest. */
export const AddPersonBody = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("guest"), name: trimmed(2, 100), phone, override: z.boolean().optional() }),
  z.object({
    kind: z.literal("child"),
    name: trimmed(2, 100),
    age: z.number({ error: "Age is required" }).int().min(0, "Age can't be negative").max(15, "Children must be under 16"),
  }),
]);

export const AddPersonInput = z.preprocess(
  (v) => (v && typeof v === "object" && !("kind" in v) ? { ...v, kind: "guest" } : v),
  AddPersonBody,
);

export const TicketToken = z.string().regex(/^[a-f0-9]{32}$/);

export const CheckinBody = z.object({ override: z.boolean().optional() });

export const UndoBody = z.object({ reason: z.string().trim().max(200).optional() });

export const PatchGuestBody = z.discriminatedUnion("action", [
  z.object({ action: z.literal("remove"), reason: z.string().trim().max(200).optional() }),
  z.object({
    action: z.literal("edit"),
    name: trimmed(2, 100),
    phone: z.string().trim().max(30).regex(/^[+\d\s()-]*$/).optional(),
  }),
]);

export const StaffCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{1,12}$/, "Code must be 1–12 letters/digits with no hyphens");

export const ImportRow = z.object({
  name: trimmed(2, 100),
  code: StaffCode,
  guest_limit: z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? null : Number(v)),
    z.number({ error: "guest_limit must be a number" }).int().min(0).max(50).nullable(),
  ),
});

export const AddStaffBody = z.object({
  name: trimmed(2, 100),
  code: StaffCode,
  guest_limit: z.number().int().min(0).max(50).nullable().optional(),
});

export const ImportBody = z.object({
  rows: z.array(z.unknown()).min(1).max(5000),
  commit: z.boolean().default(false),
});

export const StaffPatchBody = z.union([
  z.object({ guest_limit: z.number().int().min(0).max(50) }),
  z.object({ reset_token: z.literal(true) }),
]);

export const SettingsBody = z.object({
  default_guest_limit: z.number().int().min(0).max(50).optional(),
  apply_to_all: z.boolean().optional(),
  guest_changes_locked: z.boolean().optional(),
});
