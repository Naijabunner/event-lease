/* -------------------------------------------------------------------------- */
/*            Event details shown on tickets (set in .env, server-only)         */
/* -------------------------------------------------------------------------- */

export function getEventInfo() {
  return {
    name: process.env.EVENT_NAME || "Onealpha Group End-of-Year Party",
    date: process.env.EVENT_DATE || "",
    venue: process.env.EVENT_VENUE || "",
  };
}

export type EventInfo = ReturnType<typeof getEventInfo>;
