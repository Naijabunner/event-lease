import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getStaffTicket } from "@/lib/tickets";
import { getEventInfo } from "@/lib/event";
import { qrSvg } from "@/lib/qr";
import { TicketCard } from "@/components/ticket-card";
import { StaffPortal } from "./staff-portal";

/* -------------------------------------------------------------------------- */
/*     /t/[token]  (staff self-service: own ticket, guests and children)        */
/* -------------------------------------------------------------------------- */

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My event ticket · Onealpha Group" };

export default async function StaffTicketPage({ params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token;
  const data = await getStaffTicket(token);
  if (!data) notFound();
  const event = getEventInfo();
  const { staff, people, locked } = data;

  return (
    <div className="space-y-10">
      <TicketCard
        event={event}
        eyebrow={`Staff${staff.department ? ` · ${staff.department}` : ""}`}
        name={staff.name}
        code={staff.code}
        qr={await qrSvg(staff.code)}
        checkedInAt={staff.checked_in ? staff.checked_in_at : null}
      />
      <StaffPortal token={token} staff={staff} people={people} locked={locked} eventName={event.name} />
    </div>
  );
}
