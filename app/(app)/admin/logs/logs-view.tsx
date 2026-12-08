"use client";

import { useState } from "react";
import useSWR from "swr";
import { formatDateTime } from "@/lib/client";
import { useDebounced } from "@/hooks/use-debounced";
import { Badge, Card, Eyebrow, Spinner, inputClass } from "@/components/ui";
import type { AuditEntry } from "@/lib/types";

/* -------------------------------------------------------------------------- */
/*                Audit log, filterable by operator, code and action            */
/* -------------------------------------------------------------------------- */

type LogsResponse = { entries: AuditEntry[]; actions: string[]; operators: string[] };

const ACTION_TONE: Record<string, "success" | "info" | "warning" | "danger" | "neutral" | "dark"> = {
  staff_checkin: "success",
  guest_checkin: "success",
  guest_added: "info",
  undo_staff_checkin: "warning",
  undo_guest_checkin: "warning",
  guest_removed: "danger",
  override_extra_guest: "danger",
  override_guest_before_host: "danger",
  login_failed: "danger",
  login: "dark",
};

const label = (action: string) => action.replace(/_/g, " ");

export function LogsView() {
  const [operator, setOperator] = useState("");
  const [action, setAction] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const code = useDebounced(codeInput.trim(), 300);

  const qs = new URLSearchParams({ operator, action, code }).toString();
  const { data, isLoading } = useSWR<LogsResponse>(`/api/admin/logs?${qs}`, {
    keepPreviousData: true,
    refreshInterval: 10000,
  });

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Eyebrow>Accountability</Eyebrow>
        <h1 className="font-pt_sans text-4xl font-bold sm:text-5xl">Audit log</h1>
        <p className="text-ink-muted">Every state change with who did it and when. Latest 500 entries.</p>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <select className={inputClass} value={operator} onChange={(e) => setOperator(e.target.value)} aria-label="Operator">
          <option value="">All operators</option>
          {data?.operators.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <select className={inputClass} value={action} onChange={(e) => setAction(e.target.value)} aria-label="Action">
          <option value="">All actions</option>
          {data?.actions.map((a) => (
            <option key={a} value={a}>
              {label(a)}
            </option>
          ))}
        </select>
        <input
          type="search"
          className={inputClass}
          placeholder="Code, e.g. OAT or OAT-01"
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value)}
          autoCapitalize="characters"
        />
      </div>

      {isLoading && !data ? (
        <div className="flex justify-center p-10">
          <Spinner />
        </div>
      ) : data?.entries.length === 0 ? (
        <Card brutal className="p-8 text-center text-ink-muted">No entries match these filters.</Card>
      ) : (
        <>
          {/* Phones: stacked cards */}
          <ul className="space-y-3 md:hidden">
            {data?.entries.map((e) => (
              <li key={e.id}>
                <Card brutal className="p-4 shadow-none sm:shadow-none">
                  <div className="flex items-start justify-between gap-2">
                    <Badge tone={ACTION_TONE[e.action] ?? "neutral"}>{label(e.action)}</Badge>
                    <span className="text-xs text-ink-muted">{formatDateTime(e.created_at)}</span>
                  </div>
                  <p className="mt-2 text-sm">
                    {e.target_code && <b className="mr-2 font-inter">{e.target_code}</b>}
                    by {e.operator}
                  </p>
                  {e.note && <p className="mt-1 text-sm text-ink-muted">{e.note}</p>}
                </Card>
              </li>
            ))}
          </ul>

          {/* Tablets and up: table */}
          <Card brutal className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-black text-xs tracking-wider text-white uppercase">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Operator</th>
                  <th className="px-4 py-3">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data?.entries.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-muted">{formatDateTime(e.created_at)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={ACTION_TONE[e.action] ?? "neutral"}>{label(e.action)}</Badge>
                    </td>
                    <td className="px-4 py-3 font-inter font-bold">{e.target_code ?? "-"}</td>
                    <td className="px-4 py-3">{e.operator}</td>
                    <td className="px-4 py-3 text-ink-muted">{e.note ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}
