"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { ArrowUpRight, Search, UserRoundX, X } from "lucide-react";
import { useDebounced } from "@/hooks/use-debounced";
import { shortName } from "@/lib/client";
import { Badge, CodeChip, Eyebrow, Spinner, StatusBadge } from "@/components/ui";
import { LiveStats } from "@/components/live-stats";
import type { SearchResult } from "@/lib/types";

/* -------------------------------------------------------------------------- */
/*                        Search by name, staff or guest code                  */
/* -------------------------------------------------------------------------- */

function resultHref(r: SearchResult) {
  return r.type === "staff" ? `/staff/${r.id}` : `/staff/${r.staff_id}?guest=${r.id}`;
}

export function SearchView() {
  const router = useRouter();
  const params = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const q = useDebounced(query.trim(), 250);
  const input = useRef<HTMLInputElement>(null);

  // Keep the query in the URL so "Back" from a staff page restores the results.
  useEffect(() => {
    window.history.replaceState(null, "", q ? `/?q=${encodeURIComponent(q)}` : "/");
  }, [q]);

  const { data, error, isLoading } = useSWR<SearchResult[]>(
    q.length >= 2 ? `/api/search?q=${encodeURIComponent(q)}` : null,
    { keepPreviousData: true },
  );
  const results = q.length >= 2 ? (data ?? []) : [];
  const searching = isLoading || query.trim() !== q;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (results.length === 1) router.push(resultHref(results[0]));
    else input.current?.blur(); // hide the phone keyboard to reveal results
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="space-y-2">
        <Eyebrow>Entrance desk</Eyebrow>
        <h1 className="font-pt_sans text-4xl leading-tight font-bold sm:text-5xl">Who&apos;s arriving?</h1>
      </header>

      <LiveStats compact />

      <form onSubmit={onSubmit} role="search" className="sticky top-[calc(4.25rem+env(safe-area-inset-top))] z-20 -mx-5 bg-canvas/95 px-5 py-3 backdrop-blur sm:top-[5.25rem] md:-mx-10 md:px-10">
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-6 -translate-y-1/2" />
          <input
            ref={input}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name, staff code or guest code"
            aria-label="Search staff or guests"
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="search"
            className="block h-16 w-full border-2 border-black bg-white pr-14 pl-13 font-inter text-lg font-bold shadow-brutal-sm outline-none placeholder:font-medium placeholder:text-gray-400 focus:shadow-brutal [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                input.current?.focus();
              }}
              className="absolute top-1/2 right-2 flex size-12 -translate-y-1/2 items-center justify-center hover:bg-black hover:text-white"
            >
              <X className="size-5" />
            </button>
          )}
        </div>
        <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-ink-muted">
          <span>
            Try <b className="font-inter text-black">ola</b>
          </span>
          <span>
            <b className="font-inter text-black">OAT</b> staff code
          </span>
          <span>
            <b className="font-inter text-black">OAT-01</b> guest code
          </span>
        </p>
      </form>

      {q.length >= 2 && error && (
        <p className="border-l-4 border-accent-orange bg-danger-soft p-4 font-bold text-danger">{(error as Error).message}</p>
      )}

      {q.length >= 2 && !error && results.length === 0 && !searching && (
        <div className="border-2 border-dashed border-black/30 bg-white p-8 text-center sm:p-12">
          <UserRoundX className="mx-auto size-10 text-gray-400" aria-hidden />
          <p className="mt-3 font-inter text-xl font-bold">No result for “{q}”</p>
          <p className="mx-auto mt-2 max-w-sm text-ink-muted">
            Check the spelling or try the staff code. If they are not on the list, <b className="text-black">report to an admin</b>.
            Staff can&apos;t be created at the desk.
          </p>
        </div>
      )}

      {results.length > 0 && (
        <ul className="flex flex-col gap-0.5 border-2 border-black bg-black shadow-brutal-sm sm:shadow-brutal" aria-busy={searching}>
          {results.map((r) => (
            <li key={`${r.type}-${r.id}`} className="bg-white">
              <Link
                href={resultHref(r)}
                className="group relative flex items-center gap-4 p-4 transition-colors duration-300 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current sm:p-5"
              >
                {/* Wipes up from the bottom on hover, like the website's InfoCard / ContactRow */}
                <span
                  aria-hidden
                  className="absolute inset-1 bg-black transition-[clip-path] duration-300 ease-out [clip-path:inset(100%_0_0_0)] group-hover:[clip-path:inset(0_0_0_0)] motion-reduce:transition-none"
                />
                <div className="relative min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="truncate font-inter text-lg font-bold">{r.name}</span>
                    <span className="transition group-hover:invert">
                      <CodeChip code={r.code} />
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm text-ink-muted transition-colors group-hover:text-white/70">
                    {r.type === "staff"
                      ? r.department || "No department"
                      : `${r.kind === "child" ? "Child" : "Guest"} of ${shortName(r.host_name)} (${r.host_code})${r.host_department ? ` · ${r.host_department}` : ""}`}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <StatusBadge checkedIn={r.checked_in} />
                    {r.type === "staff" && r.guest_count > 0 && (
                      <Badge tone="info">
                        Has guests · {r.guest_count}/{r.guest_limit}
                      </Badge>
                    )}
                    {r.type === "staff" && r.child_count > 0 && <Badge tone="warning">{r.child_count} under 16</Badge>}
                    {r.type === "guest" && <Badge tone="warning">{r.kind === "child" ? `Child · ${r.age}` : "Guest"}</Badge>}
                  </div>
                </div>
                <ArrowUpRight
                  aria-hidden
                  className="relative size-6 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {searching && q.length >= 2 && (
        <p className="flex items-center justify-center gap-2 text-sm text-ink-muted">
          <Spinner /> Searching…
        </p>
      )}
    </div>
  );
}
