# OneAlpha Event Check-in

Entrance-desk app for the OneAlpha end-of-year event. Desk operators search staff by name or code,
check them in, and register guests. Every guest gets the host's code plus a number (`OAT-01`, `OAT-02`),
so any guest leads straight back to the person who brought them.

**Stack:** Next.js 15 (App Router) · Neon serverless Postgres (`@neondatabase/serverless`) · jose sessions ·
zod · Tailwind v4 · SWR · lucide icons. Mobile-first UI with 48px+ touch targets and bottom sheets on phones.

**Design system:** follows `onealpha-group-website`: Raleway body, PT Sans display headings, Inter for titles
and codes; square corners, black/white panels with 2px borders and hard offset shadows (InfoGrid style);
CustomButton-style black buttons with a white chevron box; wipe-up hover on rows; and the four business-line
accents (orange `#EF5223`, cargo `#408DFD`, track `#EF9D23`, lease `#00AEC4`) as the brand stripe and status
colours. Tokens live in `app/globals.css`, primitives in `components/ui.tsx`.

## Setup

```bash
npm install
cp .env.example .env            # fill in DATABASE_URL, SESSION_SECRET, DESK_PIN, ADMIN_PIN
npm run db:setup                # create tables (safe to re-run)
npm run db:seed                 # optional: 30 sample staff for a dry run
npm run dev
```

Sign in with your name plus the **desk PIN** (operator) or the **admin PIN** (admin). The name you
type is recorded on every action.

## Screens

| Route | Who | Purpose |
| --- | --- | --- |
| `/login` | everyone | Name + PIN |
| `/` | desk, admin | Live counters + debounced search (name, `OAT`, `OAT-01`) |
| `/staff/[id]` | desk, admin | Check in, add guests, check in guests, undo, remove |
| `/staff/[id]/badges` | desk, admin | Printable badges with QR codes |
| `/admin` | admin | Live stats, guest-list lock, default limit, CSV import, per-person limits, export |
| `/admin/logs` | admin | Audit log filtered by operator, action and code |
| `/t/[token]` | staff (no login) | Own gate pass + QR; add/remove guests (capped) and children under 16 (uncapped); share passes |
| `/ticket/[token]` | guest/child (no login) | Shareable gate pass with code + QR; shows "cancelled" if removed |

## Staff self-service tickets

Each staff member has a private link, `/t/<token>` (128 random bits). Their code alone (`OAT`) is easy to
guess, so the link is the credential. Admins get links from **Admin → Link** (per person) or **Ticket links
CSV** (everyone, for mail-merge/WhatsApp), and can **reset** a link if it leaks; the old one stops working at once.

- **Guests** get `OAT-01`, `OAT-02` … and count against `guest_limit`. Staff can never override the limit.
- **Children under 16** get `OAT-C01`, `OAT-C02` … with **no limit**, and don't use guest slots. Age (0–15) is required.
- Every guest/child gets a shareable pass link (`/ticket/<token>`) via the phone share sheet, WhatsApp or copy.
- When an admin turns on **Guest list lock**, the portal becomes read-only (passes still work).
- Portal actions appear in the audit log as `self:<CODE>`.

## Business rules implemented

| Question | Decision |
| --- | --- |
| Guest before host? | **Blocked.** Desk gets "Host is here: check in both"; admins can override (logged). |
| Host with zero guests? | Allowed. |
| Guest list changes after start? | Admin toggles **Guest list lock**; then only admins can add/remove. |
| Walk-ins beyond limit? | Admin override only, logged as `override_extra_guest`. |
| Phone numbers? | Optional field. |
| Children? | Under 16, uncapped, separate `-C` code series, same "arrive with host" rule. |
| Remove a checked-in guest? | Not allowed; undo the check-in first. |

## Guarantees (and how they are enforced)

- **Codes are never reused.** `staff.guest_counter` only increases; removal is a soft delete.
- **No duplicate codes.** Codes are generated in SQL, and `guests.code` is `UNIQUE`.
- **Guest limit can't be raced.** Adding a guest runs in one transaction: `SELECT … FOR UPDATE` on the staff
  row, then a single statement that checks the limit, bumps the counter, inserts the guest and writes the audit row.
  The lock matters: the spec's lock-free version let 6 simultaneous adds create 4 guests on a limit of 2.
- **No double check-ins.** `UPDATE … WHERE checked_in = FALSE`; the losing desk gets *who* and *when*.
- **Every change is audited** in the same SQL statement as the change itself.
- **Staff codes** are letters/digits only (no hyphens), so they can never collide with guest codes.
- **Offline:** a banner appears, adding guests is disabled, and nothing is ever queued.

## Testing before event day

1. `npm run db:seed`, then walk through the scenarios in the spec on a phone and a tablet.
2. With the app running: `BASE_URL=http://localhost:3000 PIN=<admin or desk pin> STAFF_CODE=CHO npm run test:race`
   to fire parallel adds and check-ins and confirm distinct codes, limit held, and a single check-in.
3. Deploy to Vercel with the same four env vars. Use Neon's **pooled** connection string.

## Notes

- The login rate limit (5 wrong PINs / 10 min per IP) is in memory per server instance. Use Upstash or a
  table if you need a global limit.
- `npm audit` reports a PostCSS advisory bundled inside Next 15's build tooling; it affects build-time CSS
  processing only, not the running app.
