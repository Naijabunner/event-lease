"use client";

import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { toast } from "sonner";
import { api, ApiClientError } from "@/lib/client";
import { parseCsv } from "@/lib/csv";
import { useDebounced } from "@/hooks/use-debounced";
import { LiveStats } from "@/components/live-stats";
import { Check, Download, FileSpreadsheet, Link2, UserPlus, Lock, LockOpen, Minus, Plus, RotateCcw, Ticket, TriangleAlert } from "lucide-react";
import { Badge, Button, Card, CodeChip, Eyebrow, Field, Spinner, StatusBadge, cx, inputClass } from "@/components/ui";
import type { AdminStaffRow, Settings } from "@/lib/types";

/* -------------------------------------------------------------------------- */
/*                                 Admin dashboard                             */
/* -------------------------------------------------------------------------- */

export function AdminView() {
  return (
    <div className="space-y-10 sm:space-y-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Eyebrow>Control room</Eyebrow>
          <h1 className="font-pt_sans text-4xl font-bold sm:text-5xl">Admin</h1>
          <p className="text-ink-muted">Live attendance, staff list and event settings.</p>
        </div>
        <div className="flex flex-wrap gap-2">
        <a
          href="/api/admin/ticket-links"
          className="flex h-12 items-center gap-2 border-2 border-black bg-white px-4 text-sm font-bold transition hover:bg-black hover:text-white"
        >
          <Ticket className="size-5" aria-hidden /> Ticket links CSV
        </a>
        <a
          href="/api/admin/export"
          className="flex h-12 items-center justify-between gap-2 bg-black pl-4 text-sm font-bold text-white transition-transform hover:scale-[1.03] active:scale-[0.97]"
        >
          Export attendance CSV
          <span className="flex size-12 items-center justify-center border-2 border-black bg-white text-black">
            <Download className="size-5" aria-hidden />
          </span>
        </a>
        </div>
      </div>

      <Section title="Live attendance" subtitle="Updates every 5 seconds">
        <LiveStats refreshMs={5000} />
      </Section>

      <div className="grid gap-8 lg:grid-cols-2">
        <AddStaffPanel />
        <ImportPanel />
        <SettingsPanel />
      </div>

      <StaffLimits />
    </div>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-inter text-2xl font-bold">{title}</h2>
        {subtitle && <p className="text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

/* --------------------------------- Settings -------------------------------- */

function SettingsPanel() {
  const { data, mutate } = useSWR<Settings>("/api/admin/settings");
  const [limit, setLimit] = useState<string>("");
  const [applyAll, setApplyAll] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  async function save(key: string, body: Record<string, unknown>, message: string) {
    setBusy(key);
    try {
      const next = await api<Settings>("/api/admin/settings", { method: "PATCH", body });
      mutate(next, false);
      toast.success(message);
      setLimit("");
      setApplyAll(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Section title="Event settings">
      <Card brutal className="divide-y-2 divide-black">
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-inter font-bold">Guest list lock</p>
            <p className="text-sm text-ink-muted">
              Once the event starts, lock it so only admins can add or remove guests. Check-ins still work.
            </p>
          </div>
          {data ? (
            <Button
              variant={data.guest_changes_locked ? "danger" : "outline"}
              chevron={false}
              loading={busy === "lock"}
              onClick={() =>
                save(
                  "lock",
                  { guest_changes_locked: !data.guest_changes_locked },
                  data.guest_changes_locked ? "Guest list unlocked" : "Guest list locked",
                )
              }
              className="shrink-0"
            >
              {data.guest_changes_locked ? (
                <>
                  <Lock className="size-4" /> Locked: unlock
                </>
              ) : (
                <>
                  <LockOpen className="size-4" /> Unlocked: lock
                </>
              )}
            </Button>
          ) : (
            <Spinner />
          )}
        </div>

        <form
          className="space-y-3 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            const n = Number(limit);
            save(
              "limit",
              { default_guest_limit: n, apply_to_all: applyAll },
              applyAll ? `Every staff member now has ${n} guest slots` : `Default guest limit set to ${n}`,
            );
          }}
        >
          <p className="font-inter font-bold">Default guest limit</p>
          <p className="text-sm text-ink-muted">
            Currently <b>{data?.default_guest_limit ?? "–"}</b>. Used for imported staff without a limit.
          </p>
          <div className="flex gap-2">
            <input
              className={cx(inputClass, "w-28")}
              type="number"
              inputMode="numeric"
              min={0}
              max={50}
              required
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              placeholder="e.g. 2"
            />
            <Button type="submit" chevron={false} loading={busy === "limit"}>
              Save
            </Button>
          </div>
          <label className="flex min-h-10 items-center gap-3 text-sm">
            <input type="checkbox" className="size-5 accent-black" checked={applyAll} onChange={(e) => setApplyAll(e.target.checked)} />
            Also apply to every existing staff member
          </label>
        </form>
      </Card>
    </Section>
  );
}

/* ---------------------------------- Import --------------------------------- */

type Preview = {
  summary: { total: number; newCount: number; updateCount: number; errorCount: number };
  errors: { line: number; message: string }[];
  preview: { line: number; name: string; code: string; guest_limit: number | null; status: "new" | "update"; warning?: string }[];
};

const TEMPLATE = "data:text/csv;charset=utf-8," + encodeURIComponent("name,code,guest_limit\nOlawale Thompson,OAT,2\n");

/* -------------------------------- Add staff -------------------------------- */

/** Refresh every cached staff-list query (whatever filter it was loaded with). */
function useRefreshStaffLists() {
  const { mutate } = useSWRConfig();
  return () => mutate((key) => typeof key === "string" && key.startsWith("/api/admin/staff"));
}

function AddStaffPanel() {
  const refreshStaff = useRefreshStaffLists();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [limit, setLimit] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [added, setAdded] = useState<AdminStaffRow | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const row = await api<AdminStaffRow>("/api/admin/staff", {
        method: "POST",
        body: { name, code, guest_limit: limit === "" ? null : Number(limit) },
      });
      setAdded(row);
      setCopied(false);
      setName("");
      setCode("");
      setLimit("");
      refreshStaff();
      toast.success(`${row.name} (${row.code}) added`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copyLink(row: AdminStaffRow) {
    const url = `${window.location.origin}/t/${row.access_token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copy this ticket link:", url);
    }
  }

  return (
    <Section title="Add a staff member">
      <Card brutal className="space-y-4 p-5">
        <form onSubmit={submit} className="space-y-4">
          <Field label="Full name">
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={100} autoComplete="off" />
          </Field>
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <Field label="Staff code" hint="Letters and digits only, e.g. OAT">
              <input
                className={cx(inputClass, "font-inter font-bold tracking-wider uppercase")}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12))}
                required
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
              />
            </Field>
            <Field label="Guests">
              <input
                className={inputClass}
                type="number"
                inputMode="numeric"
                min={0}
                max={50}
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                placeholder="Default"
              />
            </Field>
          </div>
          {error && <p className="border-l-4 border-accent-orange bg-danger-soft px-4 py-3 text-sm font-bold text-danger">{error}</p>}
          <Button type="submit" className="w-full" loading={busy}>
            <UserPlus className="size-5" aria-hidden /> Add staff
          </Button>
        </form>

        {added && (
          <div className="flex flex-wrap items-center gap-3 border-l-4 border-lease bg-success-soft px-4 py-3">
            <CodeChip code={added.code} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-inter font-bold">{added.name}</p>
              <p className="text-sm text-ink-muted">Added with {added.guest_limit} guest slots. Send them their ticket link.</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => copyLink(added)}>
              {copied ? <Check className="size-4" /> : <Link2 className="size-4" />}
              {copied ? "Copied" : "Copy ticket link"}
            </Button>
          </div>
        )}
      </Card>
    </Section>
  );
}

function ImportPanel() {
  const refreshStaff = useRefreshStaffLists();
  const [rows, setRows] = useState<Record<string, string>[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [fileError, setFileError] = useState("");

  async function onFile(file: File | undefined) {
    setPreview(null);
    setRows(null);
    setFileError("");
    if (!file) return;
    setFileName(file.name);

    const table = parseCsv(await file.text());
    const header = table[0]?.map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
    if (!header || !header.includes("name") || !header.includes("code")) {
      setFileError("The first row must be a header with at least: name, code (optional: guest_limit)");
      return;
    }
    const parsed = table.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]?.trim() ?? ""])));
    if (parsed.length === 0) {
      setFileError("The file has no staff rows");
      return;
    }
    setRows(parsed);

    setBusy(true);
    try {
      setPreview(await api<Preview>("/api/admin/import", { method: "POST", body: { rows: parsed, commit: false } }));
    } catch (e) {
      setFileError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function commit() {
    if (!rows) return;
    setBusy(true);
    try {
      await api("/api/admin/import", { method: "POST", body: { rows, commit: true } });
      toast.success(`Imported: ${preview?.summary.newCount} new, ${preview?.summary.updateCount} updated`);
      refreshStaff();
      setRows(null);
      setPreview(null);
      setFileName("");
    } catch (e) {
      toast.error((e as ApiClientError).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Import staff list">
      <Card brutal className="space-y-4 p-5">
        <p className="text-sm text-ink-muted">
          Upload a CSV with columns <code className="bg-black px-1 font-inter text-xs text-white">name, code, guest_limit</code>. Codes must be
          unique letters/digits (no hyphens). Existing codes are updated; check-ins and guest codes are kept.{" "}
          <a href={TEMPLATE} download="staff-template.csv" className="font-bold text-black underline underline-offset-2">
            Download template
          </a>
        </p>

        <label className="flex min-h-16 cursor-pointer items-center justify-center gap-2 border-2 border-dashed border-black/40 px-4 text-center font-bold transition hover:border-black hover:bg-black hover:text-white">
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              onFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {busy && !preview ? (
            <Spinner />
          ) : (
            <>
              <FileSpreadsheet className="size-5" aria-hidden />
              {fileName ? `${fileName}: choose another` : "Choose CSV file"}
            </>
          )}
        </label>

        {fileError && <p className="border-l-4 border-accent-orange bg-danger-soft px-4 py-3 text-sm font-bold text-danger">{fileError}</p>}

        {preview && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge tone="success">{preview.summary.newCount} new</Badge>
              <Badge tone="info">{preview.summary.updateCount} update</Badge>
              <Badge tone={preview.summary.errorCount ? "danger" : "neutral"}>{preview.summary.errorCount} errors</Badge>
            </div>

            {preview.errors.length > 0 && (
              <ul className="max-h-40 space-y-1 overflow-y-auto border-l-4 border-accent-orange bg-danger-soft p-3 text-sm text-danger">
                {preview.errors.map((e) => (
                  <li key={e.line}>
                    <b>Line {e.line}:</b> {e.message}
                  </li>
                ))}
              </ul>
            )}

            <ul className="max-h-72 divide-y divide-line overflow-y-auto border-2 border-black text-sm">
              {preview.preview.slice(0, 300).map((r) => (
                <li key={r.code} className="flex items-center gap-3 px-3 py-2">
                  <CodeChip code={r.code} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{r.name}</p>
                    <p className="truncate text-ink-muted">
                      Guest limit {r.guest_limit ?? "default"}
                    </p>
                    {r.warning && (
                      <p className="flex items-center gap-1 text-warning">
                        <TriangleAlert className="size-3.5" /> {r.warning}
                      </p>
                    )}
                  </div>
                  <Badge tone={r.status === "new" ? "success" : "info"}>{r.status}</Badge>
                </li>
              ))}
            </ul>

            <Button className="w-full" disabled={preview.summary.errorCount > 0} loading={busy} onClick={commit}>
              {preview.summary.errorCount > 0 ? "Fix errors to import" : `Import ${preview.preview.length} staff`}
            </Button>
          </div>
        )}
      </Card>
    </Section>
  );
}

/* ------------------------------- Staff limits ------------------------------ */

function StaffLimits() {
  const [query, setQuery] = useState("");
  const q = useDebounced(query.trim(), 250);
  const { data, mutate, isLoading } = useSWR<AdminStaffRow[]>(`/api/admin/staff?q=${encodeURIComponent(q)}`, {
    keepPreviousData: true,
  });
  const [saving, setSaving] = useState<number | null>(null);
  const [copied, setCopied] = useState<number | null>(null);

  async function copyLink(row: AdminStaffRow) {
    const url = `${window.location.origin}/t/${row.access_token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(row.id);
      setTimeout(() => setCopied(null), 2000);
      toast.success(`Ticket link for ${row.name} copied`);
    } catch {
      window.prompt("Copy this ticket link:", url);
    }
  }

  async function resetLink(row: AdminStaffRow) {
    if (!window.confirm(`Reset ${row.name}'s ticket link? The old link stops working immediately.`)) return;
    try {
      const res = await api<{ access_token: string }>(`/api/admin/staff/${row.id}`, { method: "PATCH", body: { reset_token: true } });
      mutate((rows) => rows?.map((r) => (r.id === row.id ? { ...r, access_token: res.access_token } : r)), false);
      toast.success("New link created. Copy it and send it to them.");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function setLimit(row: AdminStaffRow, limit: number) {
    if (limit < 0 || limit > 50) return;
    setSaving(row.id);
    try {
      await api(`/api/admin/staff/${row.id}`, { method: "PATCH", body: { guest_limit: limit } });
      mutate((rows) => rows?.map((r) => (r.id === row.id ? { ...r, guest_limit: limit } : r)), false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(null);
    }
  }

  return (
    <Section
      title="Staff, limits & ticket links"
      subtitle="Change how many guests each person may bring (children under 16 are unlimited). Copy a ticket link to send it to the staff member. Every change is logged."
    >
      <input
        type="search"
        className={inputClass}
        placeholder="Filter by name or code"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <Card brutal className="divide-y divide-line">
        {isLoading && !data && (
          <div className="flex justify-center p-6">
            <Spinner />
          </div>
        )}
        {data?.length === 0 && <p className="p-6 text-center text-ink-muted">No staff found.</p>}
        {data?.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-3 p-4 sm:flex-nowrap">
            <div className="min-w-0 flex-1 basis-full sm:basis-auto">
              <div className="flex items-center gap-2">
                <CodeChip code={r.code} />
                <a href={`/staff/${r.id}`} className="truncate font-inter font-bold hover:underline">
                  {r.name}
                </a>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                <StatusBadge checkedIn={r.checked_in} />
                <span>
                  {r.guest_count} guest{r.guest_count === 1 ? "" : "s"}
                  {r.child_count > 0 && ` · ${r.child_count} under 16`}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" onClick={() => copyLink(r)} aria-label={`Copy ticket link for ${r.name}`}>
                {copied === r.id ? <Check className="size-4" /> : <Link2 className="size-4" />}
                <span className="hidden sm:inline">{copied === r.id ? "Copied" : "Link"}</span>
              </Button>
              <Button variant="ghost" size="sm" className="w-10 px-0" onClick={() => resetLink(r)} aria-label={`Reset ticket link for ${r.name}`} title="Reset link">
                <RotateCcw className="size-4" />
              </Button>
            </div>
            <div className="ml-auto flex items-center gap-1" aria-label={`Guest limit for ${r.name}`}>
              <Button variant="outline" size="sm" className="w-11 px-0" disabled={saving === r.id || r.guest_limit <= 0} onClick={() => setLimit(r, r.guest_limit - 1)} aria-label="Decrease limit">
                <Minus className="size-5" />
              </Button>
              <span className="flex w-10 justify-center font-inter text-xl font-bold tabular-nums">{saving === r.id ? <Spinner /> : r.guest_limit}</span>
              <Button variant="outline" size="sm" className="w-11 px-0" disabled={saving === r.id || r.guest_limit >= 50} onClick={() => setLimit(r, r.guest_limit + 1)} aria-label="Increase limit">
                <Plus className="size-5" />
              </Button>
            </div>
          </div>
        ))}
      </Card>
      {data?.length === 200 && <p className="text-center text-sm text-ink-muted">Showing the first 200. Use the filter to narrow down.</p>}
    </Section>
  );
}
