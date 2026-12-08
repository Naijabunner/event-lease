"use client";

import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import { Button, Field, inputClass } from "@/components/ui";

/* -------------------------------------------------------------------------- */
/*                                  Login form                                 */
/* -------------------------------------------------------------------------- */

export function LoginForm() {
  const params = useSearchParams();
  const [operator, setOperator] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api("/api/auth/login", { method: "POST", body: { operator, pin } });
      const next = params.get("next");
      // Only allow same-site relative redirects.
      window.location.href = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
    } catch (err) {
      setError((err as Error).message);
      setPin("");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-5">
      <Field label="Your name or desk" hint="e.g. “Ada — Desk 1”">
        <input
          className={inputClass}
          value={operator}
          onChange={(e) => setOperator(e.target.value)}
          autoComplete="name"
          required
          minLength={2}
          maxLength={60}
          autoFocus
        />
      </Field>
      <Field label="Desk PIN">
        <input
          className={`${inputClass} font-inter tracking-[0.4em]`}
          type="password"
          inputMode="numeric"
          pattern="\d{4,12}"
          autoComplete="current-password"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          required
        />
      </Field>
      {error && (
        <p role="alert" className="border-l-4 border-accent-orange bg-danger-soft px-4 py-3 text-sm font-bold text-danger">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" loading={loading}>
        Sign in
      </Button>
    </form>
  );
}
