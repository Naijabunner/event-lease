import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getGuestTicket } from "@/lib/tickets";
import { getEventInfo } from "@/lib/event";
import { qrSvg } from "@/lib/qr";
import { TicketCard } from "@/components/ticket-card";

/* -------------------------------------------------------------------------- */
/*              /ticket/[token]  (shareable guest / child gate pass)            */
/* -------------------------------------------------------------------------- */

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your gate pass · Onealpha Group" };

export default async function GuestTicketPage({ params }: { params: Promise<{ token: string }> }) {
  const ticket = await getGuestTicket((await params).token);
  if (!ticket) notFound();
  const event = getEventInfo();
  const host = `${ticket.host_name} (${ticket.host_code})`;

  return (
    <div className="space-y-6">
      <TicketCard
        event={event}
        eyebrow={ticket.kind === "child" ? `Child · age ${ticket.age}` : "Guest"}
        name={ticket.name}
        code={ticket.code}
        subline={`${ticket.kind === "child" ? "Child" : "Guest"} of ${host}`}
        qr={await qrSvg(ticket.code)}
        checkedInAt={ticket.checked_in ? ticket.checked_in_at : null}
        cancelled={ticket.status === "removed"}
      />
      <p className="text-center text-sm text-ink-muted">
        {ticket.kind === "child"
          ? "Children check in at the gate together with their parent."
          : `Please arrive with ${ticket.host_name.split(" ")[0]}; guests check in together with their host.`}
      </p>
    </div>
  );
}
