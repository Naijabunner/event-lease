"use client";

import { useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";

/* -------------------------------------------------------------------------- */
/*            Online status + banner (nothing is ever queued offline)          */
/* -------------------------------------------------------------------------- */

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline() {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div role="status" className="sticky top-0 z-40 flex items-center justify-center gap-2 bg-accent-orange px-4 py-2.5 text-center text-sm font-bold text-white print:hidden">
      <WifiOff className="size-4 shrink-0" aria-hidden />
      You&apos;re offline. Nothing is saved until the connection is back. Adding guests is paused.
    </div>
  );
}
