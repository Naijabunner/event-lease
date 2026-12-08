import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { AppHeader } from "@/components/app-header";

/* -------------------------------------------------------------------------- */
/*                     Shell for every signed-in screen                        */
/* -------------------------------------------------------------------------- */

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <>
      <AppHeader session={session} />
      <main
        className={`mx-auto w-full max-w-6xl px-5 py-6 sm:py-10 md:px-10 print:p-0 ${
          session.role === "admin" ? "pb-24 md:pb-8" : ""
        }`}
      >
        {children}
      </main>
    </>
  );
}
