import { CalendarDays, CircleCheck, MapPin } from "lucide-react";
import { BrandStripe, Eyebrow } from "./ui";
import { Logo } from "./logo";
import type { EventInfo } from "@/lib/event";

/* -------------------------------------------------------------------------- */
/*     Gate ticket: big code + QR, in the website's black-border card style     */
/* -------------------------------------------------------------------------- */

export function TicketCard({
  event,
  eyebrow,
  name,
  code,
  subline,
  qr,
  checkedInAt,
  cancelled,
}: {
  event: EventInfo;
  eyebrow: string;
  name: string;
  code: string;
  subline?: string;
  qr: string;
  checkedInAt?: string | null;
  cancelled?: boolean;
}) {
  return (
    <article className="border-2 border-black bg-white shadow-brutal-sm sm:shadow-brutal">
      <BrandStripe />
      <div className="flex items-center justify-between gap-3 border-b-2 border-black px-5 py-4 sm:px-6">
        <Logo className="h-8 w-auto" />
        <span className="text-right text-[11px] font-bold tracking-[0.18em] uppercase">Gate pass</span>
      </div>

      <div className="grid gap-6 p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-6">
        <div className="min-w-0 space-y-3">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="font-pt_sans text-3xl leading-tight font-bold break-words sm:text-4xl">{name}</h1>
          {subline && <p className="text-ink-muted">{subline}</p>}
          <p className={`font-inter text-5xl font-bold tracking-wider sm:text-6xl ${cancelled ? "text-gray-400 line-through" : ""}`}>{code}</p>
        </div>
        <div
          aria-label={`QR code for ${code}`}
          role="img"
          className={`mx-auto size-44 border-2 border-black p-2 sm:size-40 ${cancelled ? "opacity-20" : ""}`}
          dangerouslySetInnerHTML={{ __html: qr }}
        />
      </div>

      <div className="space-y-2 border-t-2 border-black bg-canvas px-5 py-4 text-sm sm:px-6">
        <p className="font-inter font-bold">{event.name}</p>
        {event.date && (
          <p className="flex items-center gap-2 text-ink-muted">
            <CalendarDays className="size-4 shrink-0" aria-hidden /> {event.date}
          </p>
        )}
        {event.venue && (
          <p className="flex items-center gap-2 text-ink-muted">
            <MapPin className="size-4 shrink-0" aria-hidden /> {event.venue}
          </p>
        )}
      </div>

      {cancelled ? (
        <p className="bg-accent-orange px-5 py-3 text-center text-sm font-bold text-white">This ticket has been cancelled.</p>
      ) : checkedInAt ? (
        <p className="flex items-center justify-center gap-2 bg-lease px-5 py-3 text-sm font-bold text-black">
          <CircleCheck className="size-4" aria-hidden /> Checked in at the gate
        </p>
      ) : (
        <p className="bg-black px-5 py-3 text-center text-sm font-bold text-white">Show this code or QR at the gate</p>
      )}
    </article>
  );
}
