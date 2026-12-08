"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { api, ApiClientError, firstName, formatTime, shortName } from "@/lib/client";
import { useOnline } from "@/components/offline-banner";
import { ArrowLeft, ChevronRight, CircleCheck, Baby, Lock, Printer, Trash2, Undo2, UserPlus } from "lucide-react";
import { Badge, BrandStripe, Button, Card, CodeChip, Eyebrow, Field, Modal, Spinner, StatusBadge, cx, inputClass } from "@/components/ui";
import type { Guest, PersonKind, StaffDetail } from "@/lib/types";

/* -------------------------------------------------------------------------- */
/*                               Staff detail screen                           */
/* -------------------------------------------------------------------------- */

type UndoTarget = { kind: "staff" | "guest"; id: number; label: string };
type PendingGuest = { name: string; phone?: string; kind?: PersonKind; age?: number };

export function StaffView({ id, isAdmin }: { id: number; isAdmin: boolean }) {
  const highlight = Number(useSearchParams().get("guest")) || null;
  const online = useOnline();
  const { data, error, mutate } = useSWR<StaffDetail>(`/api/staff/${id}`, { refreshInterval: 10000 });

  const [busy, setBusy] = useState<string | null>(null);
  const [addKind, setAddKind] = useState<PersonKind | null>(null);
  const [newGuest, setNewGuest] = useState<Guest | null>(null);
  const [undoTarget, setUndoTarget] = useState<UndoTarget | null>(null);
  const [removeTarget, setRemoveTarget] = useState<Guest | null>(null);
  const [hostBlock, setHostBlock] = useState<Guest | null>(null);
  const [limitBlock, setLimitBlock] = useState<PendingGuest | null>(null);
  const [showRemoved, setShowRemoved] = useState(false);

  // Bring a guest found by code into view.
  useEffect(() => {
    if (highlight && data) {
      document.getElementById(`guest-${highlight}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlight, data]);

  if (error) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Card brutal className="p-6 text-center">
          <p className="font-bold text-danger">{(error as Error).message}</p>
        </Card>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex justify-center py-20 text-ink-muted">
        <Spinner className="size-6" />
      </div>
    );
  }

  const { staff, guests, locked } = data;
  const everyone = guests.filter((g) => g.status === "active");
  const active = everyone.filter((g) => g.kind === "guest");
  const kids = everyone.filter((g) => g.kind === "child");
  const removed = guests.filter((g) => g.status === "removed");
  const atLimit = active.length >= staff.guest_limit;
  const canEditGuests = !locked || isAdmin;

  /* ------------------------------- actions -------------------------------- */

  async function run(key: string, fn: () => Promise<void>) {
    if (busy) return;
    setBusy(key);
    try {
      await fn();
    } catch (err) {
      const e = err as ApiClientError;
      if (e.code === "ALREADY_CHECKED_IN") {
        toast.info(`Already checked in by ${e.data.checked_in_by} at ${formatTime(e.data.checked_in_at as string)}`);
      } else toast.error(e.message);
    } finally {
      setBusy(null);
      mutate();
    }
  }

  const checkInStaff = () =>
    run("staff", async () => {
      await api(`/api/staff/${staff.id}/checkin`, { method: "POST" });
      toast.success(`${staff.name} checked in`);
    });

  async function checkInGuest(g: Guest, override = false) {
    await run(`guest-${g.id}`, async () => {
      try {
        await api(`/api/guests/${g.id}/checkin`, { method: "POST", body: { override } });
        toast.success(`${g.name} (${g.code}) checked in`);
        setHostBlock(null);
      } catch (err) {
        if ((err as ApiClientError).code === "HOST_NOT_CHECKED_IN") setHostBlock(g);
        else throw err;
      }
    });
  }

  const checkInHostThenGuest = (g: Guest) =>
    run(`guest-${g.id}`, async () => {
      try {
        await api(`/api/staff/${staff.id}/checkin`, { method: "POST" });
      } catch (err) {
        if ((err as ApiClientError).code !== "ALREADY_CHECKED_IN") throw err;
      }
      await api(`/api/guests/${g.id}/checkin`, { method: "POST" });
      setHostBlock(null);
      toast.success(`${staff.name} and ${g.name} checked in`);
    });

  async function addGuest(guest: PendingGuest, override = false) {
    await run("add", async () => {
      try {
        const created = await api<Guest>(`/api/staff/${staff.id}/guests`, {
          method: "POST",
          body: guest.kind === "child" ? { kind: "child", name: guest.name, age: guest.age } : { ...guest, kind: "guest", override },
        });
        setAddKind(null);
        setLimitBlock(null);
        setNewGuest(created);
      } catch (err) {
        const e = err as ApiClientError;
        if (e.code === "LIMIT_REACHED" && e.data.canOverride) {
          setAddKind(null);
          setLimitBlock(guest);
        } else throw err;
      }
    });
  }

  const undo = (t: UndoTarget, reason: string) =>
    run("undo", async () => {
      const url = t.kind === "staff" ? `/api/staff/${t.id}/checkin` : `/api/guests/${t.id}/checkin`;
      await api(url, { method: "DELETE", body: { reason: reason || undefined } });
      setUndoTarget(null);
      toast.success(`Check-in undone for ${t.label}`);
    });

  const removeGuest = (g: Guest, reason: string) =>
    run("remove", async () => {
      await api(`/api/guests/${g.id}`, { method: "PATCH", body: { action: "remove", reason: reason || undefined } });
      setRemoveTarget(null);
      toast.success(`${g.code} removed. The code will not be reused.`);
    });

  /* -------------------------------- render -------------------------------- */

  return (
    <div className="space-y-8">
      <BackLink />

      {/* Staff panel */}
      <Card brutal className="overflow-hidden">
        <BrandStripe />
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-8">
          <div className="min-w-0 space-y-2">
            <Eyebrow>Staff{staff.department ? ` · ${staff.department}` : ""}</Eyebrow>
            <h1 className="font-pt_sans text-3xl leading-tight font-bold break-words sm:text-5xl">{staff.name}</h1>
            <StatusBadge checkedIn={staff.checked_in} />
          </div>
          <CodeChip code={staff.code} large />
        </div>

        <div className="border-t-2 border-black p-4 sm:p-6">
          {staff.checked_in ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3 border-l-4 border-lease bg-success-soft px-4 py-3">
                <CircleCheck className="size-7 shrink-0 text-success" aria-hidden />
                <div>
                  <p className="font-inter text-lg font-bold">Checked in at {formatTime(staff.checked_in_at)}</p>
                  <p className="text-sm text-ink-muted">by {staff.checked_in_by}</p>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setUndoTarget({ kind: "staff", id: staff.id, label: staff.name })}>
                <Undo2 className="size-4" /> Undo check-in
              </Button>
            </div>
          ) : (
            <Button size="lg" className="w-full" loading={busy === "staff"} onClick={checkInStaff}>
              Check in {firstName(staff.name)}
            </Button>
          )}
        </div>
      </Card>

      {/* Guests */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <Eyebrow>Guests</Eyebrow>
            <p className="flex items-center gap-3 font-inter text-2xl font-bold">
              {active.length} of {staff.guest_limit} slots used
              <SlotDots used={active.length} limit={staff.guest_limit} />
            </p>
          </div>
          <Link
            href={`/staff/${staff.id}/badges`}
            className="inline-flex h-10 items-center gap-2 border-2 border-black bg-white px-3 text-sm font-bold transition hover:bg-black hover:text-white"
          >
            <Printer className="size-4" aria-hidden /> Print badges
          </Link>
        </div>

        {locked && (
          <p className="flex items-start gap-2 border-l-4 border-track bg-warning-soft px-4 py-3 text-sm font-bold text-warning">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
            The guest list is locked
            {isAdmin ? " for desk operators. You can still make changes as admin." : ". Ask an admin to add or remove guests."}
          </p>
        )}

        {active.length === 0 ? (
          <div className="border-2 border-dashed border-black/30 bg-white p-8 text-center text-ink-muted">No guests registered yet.</div>
        ) : (
          <ul className="flex flex-col gap-0.5 border-2 border-black bg-black">
            {active.map((g) => (
              <li key={g.id} id={`guest-${g.id}`} className="bg-white">
                <GuestRow
                  guest={g}
                  highlighted={g.id === highlight}
                  busy={busy === `guest-${g.id}`}
                  canRemove={canEditGuests}
                  onCheckIn={() => checkInGuest(g)}
                  onUndo={() => setUndoTarget({ kind: "guest", id: g.id, label: `${g.name} (${g.code})` })}
                  onRemove={() => setRemoveTarget(g)}
                />
              </li>
            ))}
          </ul>
        )}

        {canEditGuests && (
          <div className="space-y-2">
            <Button
              size="lg"
              variant={atLimit ? "outline" : "primary"}
              className="w-full"
              disabled={!online || (atLimit && !isAdmin)}
              onClick={() => (atLimit && isAdmin ? setLimitBlock({ name: "", phone: "" }) : setAddKind("guest"))}
            >
              <UserPlus className="size-5" aria-hidden />
              {atLimit ? (isAdmin ? "Add guest (over limit)" : "Guest limit reached") : "Add guest"}
            </Button>
            {!online && <p className="text-center text-sm font-bold text-danger">Adding guests is paused while offline.</p>}
            {atLimit && !isAdmin && online && (
              <p className="text-center text-sm text-ink-muted">
                {staff.name} has used all {staff.guest_limit} slots. Walk-ins beyond the limit need an admin.
              </p>
            )}
          </div>
        )}

        {/* Children under 16: separate code series, never capped */}
        <div className="space-y-3 pt-4">
          <div className="space-y-1">
            <Eyebrow>Children under 16 · no limit</Eyebrow>
            <p className="font-inter text-2xl font-bold">
              {kids.length} child{kids.length === 1 ? "" : "ren"}
            </p>
          </div>
          {kids.length > 0 && (
            <ul className="flex flex-col gap-0.5 border-2 border-black bg-black">
              {kids.map((g) => (
                <li key={g.id} id={`guest-${g.id}`} className="bg-white">
                  <GuestRow
                    guest={g}
                    highlighted={g.id === highlight}
                    busy={busy === `guest-${g.id}`}
                    canRemove={canEditGuests}
                    onCheckIn={() => checkInGuest(g)}
                    onUndo={() => setUndoTarget({ kind: "guest", id: g.id, label: `${g.name} (${g.code})` })}
                    onRemove={() => setRemoveTarget(g)}
                  />
                </li>
              ))}
            </ul>
          )}
          {canEditGuests && (
            <Button size="lg" variant="outline" className="w-full" disabled={!online} onClick={() => setAddKind("child")}>
              <Baby className="size-5" aria-hidden /> Add child
            </Button>
          )}
        </div>

        {removed.length > 0 && (
          <div>
            <button onClick={() => setShowRemoved((v) => !v)} className="flex h-10 items-center gap-1 text-sm font-bold text-ink-muted hover:text-black">
              <ChevronRight className={cx("size-4 transition-transform", showRemoved && "rotate-90")} aria-hidden />
              Removed guests ({removed.length})
            </button>
            {showRemoved && (
              <ul className="mt-2 divide-y divide-line border border-line bg-white">
                {removed.map((g) => (
                  <li key={g.id} className="flex items-center gap-3 px-4 py-2.5 text-sm text-ink-muted">
                    <span className="font-inter font-bold line-through">{g.code}</span>
                    <span className="min-w-0 flex-1 truncate">{g.name}</span>
                    <Badge tone="danger">Removed</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* -------------------------------- modals -------------------------------- */}

      <AddGuestModal kind={addKind} onClose={() => setAddKind(null)} busy={busy === "add"} onSubmit={(g) => addGuest(g)} hostCode={staff.code} />

      <Modal open={!!newGuest} onClose={() => setNewGuest(null)} title={newGuest?.kind === "child" ? "Child added" : "Guest added"}>
        {newGuest && (
          <div className="space-y-5 text-center">
            <p className="text-ink-muted">Write this code on the badge or wristband:</p>
            <p className="border-2 border-black bg-black py-7 font-inter text-5xl font-bold tracking-wider text-white shadow-brutal-sm">
              {newGuest.code}
            </p>
            <p>
              <b className="font-inter text-lg">{newGuest.name}</b>
              <br />
              <span className="text-ink-muted">
                {newGuest.kind === "child" ? `Child (age ${newGuest.age}) of` : "Guest of"} {shortName(staff.name)} ({staff.code})
              </span>
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                onClick={() => {
                  const g = newGuest;
                  setNewGuest(null);
                  checkInGuest(g);
                }}
              >
                Check in now
              </Button>
              <Button variant="outline" onClick={() => setNewGuest(null)} data-autofocus>
                Done
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!hostBlock} onClose={() => setHostBlock(null)} title="Host not checked in">
        {hostBlock && (
          <div className="space-y-4">
            <p>
              <b>{staff.name}</b> ({staff.code}) hasn&apos;t checked in yet. Guests check in with their host, so the desk always
              knows who they belong to.
            </p>
            <div className="grid gap-2">
              <Button loading={busy === `guest-${hostBlock.id}`} onClick={() => checkInHostThenGuest(hostBlock)}>
                Host is here: check in both
              </Button>
              {isAdmin && (
                <Button variant="outline" onClick={() => checkInGuest(hostBlock, true)}>
                  Admin override: guest only
                </Button>
              )}
              <Button variant="ghost" onClick={() => setHostBlock(null)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!limitBlock} onClose={() => setLimitBlock(null)} title="Over the guest limit">
        {limitBlock && (
          <OverrideGuestForm
            initial={limitBlock}
            limit={staff.guest_limit}
            busy={busy === "add"}
            onCancel={() => setLimitBlock(null)}
            onSubmit={(g) => addGuest(g, true)}
          />
        )}
      </Modal>

      <ReasonModal
        open={!!undoTarget}
        title="Undo check-in?"
        message={undoTarget ? `This marks ${undoTarget.label} as not arrived. The undo is recorded in the audit log.` : ""}
        confirmLabel="Undo check-in"
        busy={busy === "undo"}
        onClose={() => setUndoTarget(null)}
        onConfirm={(reason) => undoTarget && undo(undoTarget, reason)}
      />

      <ReasonModal
        open={!!removeTarget}
        title={`Remove ${removeTarget?.code}?`}
        message={
          removeTarget ? `${removeTarget.name} will be removed from the list. The code ${removeTarget.code} is retired and never reused.` : ""
        }
        confirmLabel="Remove guest"
        busy={busy === "remove"}
        onClose={() => setRemoveTarget(null)}
        onConfirm={(reason) => removeTarget && removeGuest(removeTarget, reason)}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Pieces                                     */
/* -------------------------------------------------------------------------- */

function BackLink() {
  return (
    <button
      onClick={() => (history.length > 1 ? history.back() : (location.href = "/"))}
      className="group -ml-1 inline-flex h-10 items-center gap-1.5 px-1 text-sm font-bold tracking-wider uppercase print:hidden"
    >
      <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden /> Back to search
    </button>
  );
}

function SlotDots({ used, limit }: { used: number; limit: number }) {
  if (limit > 8) return null;
  return (
    <span className="flex gap-1" aria-hidden>
      {Array.from({ length: Math.max(limit, used) }, (_, i) => (
        <span key={i} className={cx("size-3 border-2 border-black", i < used ? (i < limit ? "bg-black" : "bg-accent-orange") : "bg-white")} />
      ))}
    </span>
  );
}

function GuestRow({
  guest: g,
  highlighted,
  busy,
  canRemove,
  onCheckIn,
  onUndo,
  onRemove,
}: {
  guest: Guest;
  highlighted: boolean;
  busy: boolean;
  canRemove: boolean;
  onCheckIn: () => void;
  onUndo: () => void;
  onRemove: () => void;
}) {
  return (
    <div className={cx("p-4 transition sm:p-5", highlighted && "bg-warning-soft outline-2 -outline-offset-4 outline-track")}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <CodeChip code={g.code} large />
          <div className="min-w-0">
            <p className="truncate font-inter text-lg font-bold">{g.name}</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
              <StatusBadge checkedIn={g.checked_in} />
              {g.kind === "child" && <Badge tone="warning">Age {g.age}</Badge>}
              {g.phone && <span>{g.phone}</span>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:shrink-0">
          {g.checked_in ? (
            <>
              <span className="flex-1 text-sm sm:text-right">
                <b className="font-inter text-success">In at {formatTime(g.checked_in_at)}</b>
                <br />
                <span className="text-ink-muted">by {g.checked_in_by}</span>
              </span>
              <Button variant="ghost" size="sm" onClick={onUndo}>
                <Undo2 className="size-4" /> Undo
              </Button>
            </>
          ) : (
            <>
              <Button className="flex-1 sm:flex-none" loading={busy} onClick={onCheckIn}>
                Check in
              </Button>
              {canRemove && (
                <Button variant="outline" onClick={onRemove} aria-label={`Remove ${g.name}`} className="w-12 px-0">
                  <Trash2 className="size-5" />
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function AddGuestModal({
  kind,
  onClose,
  onSubmit,
  busy,
  hostCode,
}: {
  kind: PersonKind | null;
  onClose: () => void;
  onSubmit: (g: PendingGuest) => void;
  busy: boolean;
  hostCode: string;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const isChild = kind === "child";

  useEffect(() => {
    if (kind) {
      setName("");
      setPhone("");
      setAge("");
    }
  }, [kind]);

  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit(isChild ? { kind: "child", name, age: Number(age) } : { kind: "guest", name, phone: phone || undefined });
  }

  return (
    <Modal open={!!kind} onClose={onClose} title={isChild ? "Add child (under 16)" : "Add guest"}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={isChild ? "Child's name" : "Guest name"}>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={100} autoComplete="off" />
        </Field>
        {isChild ? (
          <Field label="Age" hint="Under 16 only. Older children are added as guests.">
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
        <p className="text-sm text-ink-muted">
          A code like <b className="font-inter text-black">{hostCode}-{isChild ? "C" : ""}0X</b> is generated when you save.
          {isChild && " Children don't use guest slots."}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" chevron={false} loading={busy}>
            {isChild ? "Save child" : "Save guest"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function OverrideGuestForm({
  initial,
  limit,
  busy,
  onCancel,
  onSubmit,
}: {
  initial: PendingGuest;
  limit: number;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (g: PendingGuest) => void;
}) {
  const [name, setName] = useState(initial.name);
  const [phone, setPhone] = useState(initial.phone ?? "");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ name, phone: phone || undefined });
      }}
      className="space-y-4"
    >
      <p className="border-l-4 border-accent-orange bg-danger-soft px-4 py-3 text-sm text-danger">
        All {limit} slots are used. Adding another guest is an <b>admin override</b> and will be recorded in the audit
        log under your name.
      </p>
      <Field label="Guest name">
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={100} />
      </Field>
      <Field label="Phone (optional)">
        <input className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" maxLength={30} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" chevron={false} loading={busy}>
          Override &amp; add
        </Button>
      </div>
    </form>
  );
}

function ReasonModal({
  open,
  title,
  message,
  confirmLabel,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  busy: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  useEffect(() => {
    if (open) setReason("");
  }, [open]);

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(reason.trim());
        }}
        className="space-y-4"
      >
        <p>{message}</p>
        <Field label="Reason (optional)">
          <input className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="e.g. tapped the wrong person" />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" chevron={false} loading={busy}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
