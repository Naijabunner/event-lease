"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ClipboardList, LogOut, ScanSearch, Settings2 } from "lucide-react";
import { api } from "@/lib/client";
import { Logo } from "./logo";
import { BrandStripe, Spinner, cx } from "./ui";
import type { Session } from "@/lib/auth";

/* -------------------------------------------------------------------------- */
/*   Header in the website's navbar style: logo left, black menu block right.  */
/*   Admins on phones get a bottom tab bar so navigation stays in thumb reach.  */
/* -------------------------------------------------------------------------- */

export function AppHeader({ session }: { session: Session }) {
  const pathname = usePathname();
  const [signingOut, setSigningOut] = useState(false);
  const isAdmin = session.role === "admin";

  const links = [
    { href: "/", label: "Check-in", Icon: ScanSearch, active: pathname === "/" || pathname.startsWith("/staff") },
    ...(isAdmin
      ? [
          { href: "/admin", label: "Admin", Icon: Settings2, active: pathname === "/admin" },
          { href: "/admin/logs", label: "Audit log", Icon: ClipboardList, active: pathname.startsWith("/admin/logs") },
        ]
      : []),
  ];

  async function signOut() {
    setSigningOut(true);
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.href = "/login";
  }

  return (
    <>
      <header className="sticky top-0 z-30 bg-canvas/95 pt-[env(safe-area-inset-top)] backdrop-blur print:hidden">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5 sm:h-20 md:px-10">
          <Link href="/" aria-label="Home" className="shrink-0">
            <Logo className="h-9 w-auto sm:h-11" />
          </Link>
          <span className="hidden border-l-2 border-black pl-3 text-xs font-bold tracking-[0.18em] uppercase sm:block">
            Event check-in
          </span>

          <div className="ml-auto flex min-w-0 items-center gap-2">
            {/* Black menu block, like the website's desktop nav */}
            <div className="flex h-11 items-center bg-black px-2 text-white">
              {isAdmin && (
                <nav className="hidden items-center md:flex">
                  {links.map((l) => (
                    <Link key={l.href} href={l.href} className="group relative px-3 py-1 text-sm font-bold">
                      {l.label}
                      <span
                        className={cx(
                          "absolute right-3 -bottom-0.5 left-3 h-[1.5px] origin-left bg-current transition-transform duration-300 group-hover:scale-x-100",
                          l.active ? "scale-x-100" : "scale-x-0",
                        )}
                      />
                    </Link>
                  ))}
                  <span className="mx-2 h-5 w-px bg-white/25" />
                </nav>
              )}
              <span className="max-w-[9rem] truncate px-2 text-xs font-semibold sm:max-w-[14rem] sm:text-sm">
                {session.operator}
                <span className="hidden text-white/50 sm:inline"> · {isAdmin ? "Admin" : "Desk"}</span>
              </span>
            </div>
            <button
              onClick={signOut}
              disabled={signingOut}
              aria-label="Sign out"
              className="flex size-11 items-center justify-center border-2 border-black bg-white transition hover:bg-black hover:text-white disabled:opacity-50"
            >
              {signingOut ? <Spinner /> : <LogOut className="size-5" />}
            </button>
          </div>
        </div>
        <BrandStripe className="h-1" />
      </header>

      {isAdmin && (
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t-2 border-black bg-black pb-[env(safe-area-inset-bottom)] text-white md:hidden print:hidden">
          {links.map(({ href, label, Icon, active }) => (
            <Link
              key={href}
              href={href}
              className={cx(
                "flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-bold",
                active ? "bg-white text-black" : "text-white/70",
              )}
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
