import { BrandStripe } from "@/components/ui";

/* -------------------------------------------------------------------------- */
/*         Public shell (no session): staff portal + guest tickets              */
/* -------------------------------------------------------------------------- */

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <BrandStripe className="h-1.5" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-8 pb-16 sm:pt-12">{children}</main>
      <footer className="bg-black px-5 py-8 text-center text-sm text-gray-400">
        Copyright © {new Date().getFullYear()} / Onealpha Group Limited
      </footer>
    </div>
  );
}
