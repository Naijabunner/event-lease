"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { Baby, Check, Copy, Lock, Share2, Trash2, UserPlus } from "lucide-react";
import { api } from "@/lib/client";
import { useOnline } from "@/components/offline-banner";
import { Badge, Button, CodeChip, Eyebrow, Field, Modal, StatusBadge, cx, inputClass } from "@/components/ui";
import type { TicketStaff } from "@/lib/tickets";
import type { Guest, PersonKind } from "@/lib/types";

/* -------------------------------------------------------------------------- */
/*     Staff self-service: add guests (capped) and children under 16 (not       */
/*     capped), then share each person's gate pass link.                        */
/* -------------------------------------------------------------------------- */

type Props = { token: string; staff: TicketStaff; people: Guest[]; locked: boolean; eventName: string };

export function StaffPortal({ token, staff, people, locked, eventName }: Props) {
  const router = useRouter();
  const online = useOnline();
  const [, startRefresh] = useTransition();
  const [adding, setAdding] = useState<PersonKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Guest | null>(null);
  const [removeTarget, setRemoveTarget] = useState<Guest | null>(null);

  const guests = people.filter((p) => p.kind === "guest");
  const children = people.filter((p) => p.kind === "child");
  const atLimit = guests.length >= staff.guest_limit;
  const firstName = staff.name.split(" ")[0];

  const refresh = () => startRefresh(() => router.refresh());

  async function add(body: Record<string, unknown>) {
    setBusy(true);
    try {
      const person = await api<Guest>(`/api/public/ticket/${token}/guests`, { method: "POST", body });
      setAdding(null);
      setCreated(person);
      refresh();
    } catch (e) {
      toast.error((e as Error).message);
      refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(p: Guest) {
    setBusy(true);
    try {
      await api(`/api/public/ticket/${token}/guests/${p.id}`, { method: "DELETE" });
      toast.success(`${p.name} removed. Their pass ${p.code} no longer works.`);
      setRemoveTarget(null);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      refresh();
    }
  }

  return (
    <div className="space-y-10">
      {locked && (
        <p className="flex items-start gap-2 border-l-4 border-track bg-warning-soft px-4 py-3 text-sm font-bold text-warning">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
          Guest registration has closed. Your passes below still work at the gate.
        </p>
      )}

      {/* --------------------------------- Guests -------------------------------- */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="space-y-1">
            <Eyebrow>Your guests</Eyebrow>
            <h2 className="font-inter text-2xl font-bold">
              {guests.length} of {staff.guest_limit} guest{staff.guest_limit === 1 ? "" : "s"}
            </h2>
          </div>
        </div>

        <PeopleList people={guests} empty="No guests yet." onRemove={locked ? undefined : setRemoveTarget} hostName={staff.name} eventName={eventName} />

        {!locked && (
          <>
            <Button size="lg" className="w-full" disabled={atLimit || !online} onClick={() => setAdding("guest")}>
              <UserPlus className="size-5" aria-hidden />
              {atLimit ? "All guest slots used" : "Add a guest"}
            </Button>
            {atLimit && (
              <p className="text-center text-sm text-ink-muted">
                Need another slot? Speak to the event team. Children under 16 can still be added below.
              </p>
            )}
          </>
        )}
      </section>

      {/* -------------------------------- Children ------------------------------- */}
      <section className="space-y-4">
        <div className="space-y-1">
          <Eyebrow>Children under 16</Eyebrow>
          <h2 className="font-inter text-2xl font-bold">
            {children.length} child{children.length === 1 ? "" : "ren"}
          </h2>
          <p className="text-sm text-ink-muted">Children don&apos;t use your guest slots, and there&apos;s no limit.</p>
        </div>

        <PeopleList people={children} empty="No children added." onRemove={locked ? undefined : setRemoveTarget} hostName={staff.name} eventName={eventName} />

        {!locked && (
          <Button size="lg" variant="outline" className="w-full" disabled={!online} onClick={() => setAdding("child")}>
            <Baby className="size-5" aria-hidden /> Add a child
          </Button>
        )}
        {!online && <p className="text-center text-sm font-bold text-danger">You&apos;re offline. Reconnect to add people.</p>}
      </section>

      {/* --------------------------------- Modals -------------------------------- */}
      <AddPersonModal kind={adding} busy={busy} onClose={() => setAdding(null)} onSubmit={add} />

      <Modal open={!!created} onClose={() => setCreated(null)} title={created?.kind === "child" ? "Child added" : "Guest added"}>
        {created && (
          <div className="space-y-5">
            <div className="border-2 border-black bg-black py-6 text-center text-white shadow-brutal-sm">
              <p className="text-xs font-bold tracking-[0.18em] text-white/60 uppercase">Gate code</p>
              <p className="mt-1 font-inter text-5xl font-bold tracking-wider">{created.code}</p>
            </div>
            <p className="text-center">
              <b className="font-inter text-lg">{created.name}</b>
              <br />
              <span className="text-ink-muted">
                {created.kind === "child" ? `Age ${created.age}` : `Your guest`} · arrives with {firstName}
              </span>
            </p>
            <p className="text-center text-sm text-ink-muted">
              Send them their pass. It shows the code and a QR to scan at the gate.
            </p>
            <ShareActions person={created} hostName={staff.name} eventName={eventName} full />
            <Button variant="ghost" className="w-full" onClick={() => setCreated(null)} data-autofocus>
              Done
            </Button>
          </div>
        )}
      </Modal>

      <Modal open={!!removeTarget} onClose={() => setRemoveTarget(null)} title={`Remove ${removeTarget?.name ?? ""}?`}>
        {removeTarget && (
          <div className="space-y-4">
            <p>
              Their pass <b className="font-inter">{removeTarget.code}</b> will stop working. The code won&apos;t be reused
              {removeTarget.kind === "guest" ? ", and the guest slot becomes free again." : "."}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => setRemoveTarget(null)}>
                Cancel
              </Button>
              <Button variant="danger" chevron={false} loading={busy} onClick={() => remove(removeTarget)}>
                Remove
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   Pieces                                    */
/* -------------------------------------------------------------------------- */

function PeopleList({
  people,
  empty,
  onRemove,
  hostName,
  eventName,
}: {
  people: Guest[];
  empty: string;
  onRemove?: (p: Guest) => void;
  hostName: string;
  eventName: string;
}) {
  if (people.length === 0) {
    return <div className="border-2 border-dashed border-black/30 bg-white p-6 text-center text-ink-muted">{empty}</div>;
  }
  return (
    <ul className="flex flex-col gap-0.5 border-2 border-black bg-black">
      {people.map((p) => (
        <li key={p.id} className="space-y-3 bg-white p-4">
          <div className="flex items-start gap-3">
            <CodeChip code={p.code} large />
            <div className="min-w-0 flex-1">
              <p className="truncate font-inter text-lg font-bold">{p.name}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                <StatusBadge checkedIn={p.checked_in} />
                {p.kind === "child" && <Badge tone="warning">Age {p.age}</Badge>}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <ShareActions person={p} hostName={hostName} eventName={eventName} />
            {onRemove && !p.checked_in && (
              <Button variant="outline" size="sm" className="w-10 px-0" aria-label={`Remove ${p.name}`} onClick={() => onRemove(p)}>
                <Trash2 className="size-4" />
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function ticketUrl(p: Guest) {
  return `${window.location.origin}/ticket/${p.access_token}`;
}

function shareText(p: Guest, hostName: string, eventName: string) {
  const role = p.kind === "child" ? "child" : "guest";
  return `Hi ${p.name.split(" ")[0]}! You're on the list for ${eventName} as ${hostName}'s ${role}. Your gate code is ${p.code}. Show this pass at the gate:`;
}

/** Native share sheet on phones, WhatsApp and copy-link everywhere. */
function ShareActions({ person, hostName, eventName, full }: { person: Guest; hostName: string; eventName: string; full?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator !== "undefined" && "share" in navigator), []);

  const text = shareText(person, hostName, eventName);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${text} ${ticketUrl(person)}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy. Long-press the link instead.");
    }
  }

  async function share() {
    try {
      await navigator.share({ title: `${eventName} · ${person.code}`, text, url: ticketUrl(person) });
    } catch {
      /* user cancelled */
    }
  }

  const whatsapp = () =>
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${ticketUrl(person)}`)}`, "_blank", "noopener,noreferrer");

  return (
    <div className={cx("flex flex-1 gap-2", full && "flex-col")}>
      {canShare && (
        <Button size={full ? "lg" : "sm"} className="flex-1" chevron={full} onClick={share}>
          <Share2 className="size-4" aria-hidden /> Share pass
        </Button>
      )}
      <Button size={full ? "lg" : "sm"} variant="outline" className="flex-1" onClick={whatsapp}>
        <WhatsAppIcon /> WhatsApp
      </Button>
      <Button size={full ? "lg" : "sm"} variant="outline" className={cx(full ? "flex-1" : "w-10 px-0")} onClick={copy} aria-label="Copy pass link">
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        {full && (copied ? "Copied" : "Copy link")}
      </Button>
    </div>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.28-.1-.48-.15-.68.15-.2.3-.78.97-.95 1.17-.18.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.38-.02-.53-.08-.15-.68-1.62-.93-2.22-.24-.58-.49-.5-.68-.51h-.58c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.18-1.41-.08-.13-.28-.2-.58-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.31l-.34-.2-3.56.93.95-3.47-.22-.36a9.4 9.4 0 0 1-1.45-5.01c0-5.2 4.24-9.43 9.44-9.43 2.52 0 4.89.98 6.67 2.77a9.37 9.37 0 0 1 2.76 6.67c0 5.2-4.24 9.43-9.44 9.43m8.03-17.46A11.28 11.28 0 0 0 12.05.72C5.8.72.7 5.8.7 12.07c0 2 .52 3.95 1.52 5.67L.6 23.62l6.02-1.58a11.3 11.3 0 0 0 5.42 1.38h.01c6.26 0 11.35-5.09 11.36-11.35 0-3.03-1.18-5.88-3.33-8.03" />
    </svg>
  );
}

function AddPersonModal({
  kind,
  busy,
  onClose,
  onSubmit,
}: {
  kind: PersonKind | null;
  busy: boolean;
  onClose: () => void;
  onSubmit: (body: Record<string, unknown>) => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");

  useEffect(() => {
    if (kind) {
      setName("");
      setPhone("");
      setAge("");
    }
  }, [kind]);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (kind === "child") onSubmit({ kind, name, age: Number(age) });
    else onSubmit({ kind: "guest", name, phone: phone || undefined });
  }

  return (
    <Modal open={!!kind} onClose={onClose} title={kind === "child" ? "Add a child" : "Add a guest"}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={kind === "child" ? "Child's full name" : "Guest's full name"}>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={100} autoComplete="off" />
        </Field>
        {kind === "child" ? (
          <Field label="Age" hint="Children must be under 16. Older children are added as guests.">
            <select className={inputClass} value={age} onChange={(e) => setAge(e.target.value)} required>
              <option value="" disabled>
                Select age
              </option>
              {Array.from({ length: 16 }, (_, i) => (
                <option key={i} value={i}>
                  {i === 0 ? "Under 1" : `${i} year${i === 1 ? "" : "s"}`}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <Field label="Phone (optional)">
            <input className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" maxLength={30} />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" chevron={false} loading={busy}>
            {kind === "child" ? "Add child" : "Add guest"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
