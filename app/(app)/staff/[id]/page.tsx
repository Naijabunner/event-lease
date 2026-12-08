import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { StaffView } from "./staff-view";

/* -------------------------------------------------------------------------- */
/*                        /staff/[id]  (detail + actions)                      */
/* -------------------------------------------------------------------------- */

export default async function StaffPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const staffId = Number(id);
  if (!Number.isSafeInteger(staffId) || staffId <= 0) notFound();
  const session = await getSession();

  return (
    <Suspense>
      <StaffView id={staffId} isAdmin={session?.role === "admin"} />
    </Suspense>
  );
}
