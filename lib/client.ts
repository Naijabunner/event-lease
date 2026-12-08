/* -------------------------------------------------------------------------- */
/*                     Browser-side fetch helpers (no DB access)               */
/* -------------------------------------------------------------------------- */

export class ApiClientError extends Error {
  constructor(
    public status: number,
    message: string,
    public data: Record<string, unknown> = {},
  ) {
    super(message);
  }
  get code() {
    return this.data.code as string | undefined;
  }
}

export async function api<T = unknown>(url: string, init?: { method?: string; body?: unknown }) {
  let res: Response;
  try {
    res = await fetch(url, {
      method: init?.method ?? "GET",
      headers: init?.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiClientError(0, "No connection. Nothing was saved — try again when back online.");
  }

  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && typeof window !== "undefined" && !url.startsWith("/api/auth/")) {
    window.location.href = `/login?next=${encodeURIComponent(location.pathname)}`;
  }
  if (!res.ok) throw new ApiClientError(res.status, data.error ?? `Request failed (${res.status})`, data);
  return data as T;
}

export const fetcher = <T,>(url: string) => api<T>(url);

export function formatTime(iso: string | null | undefined) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });
}

/** "Olawale Thompson" → "Olawale T." */
export function shortName(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0];
}
