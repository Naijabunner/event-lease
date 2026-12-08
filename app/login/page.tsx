import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { BrandStripe } from "@/components/ui";
import { LoginForm } from "./login-form";

/* -------------------------------------------------------------------------- */
/*                               /login  (desk PIN)                            */
/* -------------------------------------------------------------------------- */

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Black brand panel, like the website footer / hover states */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-black p-12 text-white lg:flex">
        <Logo inverted className="h-12 w-auto" />
        <div className="relative z-10">
          <p className="mb-4 text-sm font-semibold tracking-[0.2em] text-white/60 uppercase">End-of-year event · 2026</p>
          <h1 className="max-w-lg font-pt_sans text-6xl leading-[1.05] font-bold">
            Welcome to the{" "}
            <span className="bg-gradient-to-r from-accent-orange via-lease to-[#0070F3] bg-clip-text text-transparent">
              celebration
            </span>
          </h1>
          <p className="mt-5 max-w-md text-lg text-white/60">
            Search staff, check them in and register their guests. Every guest code leads back to its host.
          </p>
        </div>
        <div className="relative z-10 space-y-6">
          <div className="flex gap-0.5 font-inter text-sm font-bold">
            {["OAT", "OAT-01", "OAT-02"].map((c) => (
              <span key={c} className="border-2 border-white px-3 py-1.5">
                {c}
              </span>
            ))}
          </div>
          <BrandStripe className="w-80" />
        </div>
        <div aria-hidden className="absolute -right-32 -bottom-32 size-[28rem] rotate-12 border-[3rem] border-white/5" />
      </section>

      <section className="flex flex-col justify-center px-5 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-12 lg:hidden">
            <Logo className="h-11 w-auto" />
            <BrandStripe className="mt-4 w-40" />
          </div>
          <p className="text-sm font-semibold tracking-[0.2em] text-gray-500 uppercase">Event check-in</p>
          <h2 className="mt-2 font-pt_sans text-4xl font-bold sm:text-5xl">Sign in to the desk</h2>
          <p className="mt-3 text-ink-muted">Enter your name so every check-in is attributed to you.</p>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </section>
    </div>
  );
}
