"use client";

import useSWR from "swr";
import type { Stats } from "@/lib/types";
import { cx } from "./ui";

/* -------------------------------------------------------------------------- */
/*    Live counters in the website's InfoGrid style: white cells separated by   */
/*    2px black lines inside a bordered block with a hard shadow.               */
/* -------------------------------------------------------------------------- */

export function LiveStats({ compact, refreshMs = 10000 }: { compact?: boolean; refreshMs?: number }) {
  const { data } = useSWR<Stats>("/api/stats", { refreshInterval: refreshMs });
  const s = data ?? { staff_total: 0, staff_in: 0, guests_total: 0, guests_in: 0, children_total: 0, children_in: 0 };

  const items = [
    { label: "Staff in", value: s.staff_in, of: s.staff_total, bar: "bg-cargo" },
    { label: "Guests in", value: s.guests_in, of: s.guests_total, bar: "bg-track" },
    { label: "Children in", value: s.children_in, of: s.children_total, bar: "bg-accent-orange" },
    {
      label: "Arrived",
      value: s.staff_in + s.guests_in + s.children_in,
      of: s.staff_total + s.guests_total + s.children_total,
      bar: "bg-lease",
    },
  ];

  return (
    <ul
      className={cx(
        "grid grid-cols-2 gap-0.5 border-2 border-black bg-black sm:grid-cols-4",
        compact ? "shadow-brutal-sm" : "shadow-brutal-sm sm:shadow-brutal",
      )}
    >
      {items.map((it) => {
        const pct = it.of ? Math.round((it.value / it.of) * 100) : 0;
        return (
          <li key={it.label} className={cx("bg-white", compact ? "p-3" : "p-4 sm:p-6")}>
            <p className="text-[11px] font-bold tracking-wider text-gray-500 uppercase sm:text-xs">{it.label}</p>
            <p className={cx("mt-1 font-inter font-bold tabular-nums", compact ? "text-2xl" : "text-3xl sm:text-5xl")}>
              {data ? it.value : "–"}
              <span className="text-sm font-medium text-ink-muted sm:text-base"> / {data ? it.of : "–"}</span>
            </p>
            <div className="mt-2 h-1.5 bg-grey-200">
              <div className={cx("h-full transition-all duration-500", it.bar)} style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
