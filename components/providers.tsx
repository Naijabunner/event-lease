"use client";

import { SWRConfig } from "swr";
import { Toaster } from "sonner";
import { fetcher } from "@/lib/client";
import type { ReactNode } from "react";

/* -------------------------------------------------------------------------- */
/*                     Global client providers (SWR + toasts)                  */
/* -------------------------------------------------------------------------- */

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SWRConfig value={{ fetcher, revalidateOnFocus: true, shouldRetryOnError: false }}>
      {children}
      <Toaster
        position="top-center"
        closeButton
        toastOptions={{
          duration: 3500,
          // Square, black-bordered toasts with a hard shadow, matching the website.
          style: {
            borderRadius: 0,
            border: "2px solid #000",
            boxShadow: "4px 4px 0 0 #000",
            fontFamily: "var(--font-raleway)",
            fontWeight: 600,
            color: "#000",
          },
        }}
      />
    </SWRConfig>
  );
}
