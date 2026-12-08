import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { getSql } from "@/lib/db";
import { Logo } from "@/components/logo";
import { BrandStripe, Eyebrow } from "@/components/ui";
import { PrintButton } from "./print-button";

/* -------------------------------------------------------------------------- */
/*          /staff/[id]/badges  (print view, QR encodes the guest code)         */
/* -------------------------------------------------------------------------- */

export const dynamic = "force-dynamic";

export default async function BadgesPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  const sql = getSql();

  const [[staff], guests] = await Promise.all([
    sql`SELECT id, name, code, department FROM staff WHERE id = ${id}`,
    sql`SELECT id, kind, age, code, name FROM guests
        WHERE staff_id = ${id} AND status = 'active' ORDER BY kind DESC, id`,
  ]);
  if (!staff) notFound();

  const badges = await Promise.all(
    [
      { code: staff.code as string, name: staff.name as string, line: (staff.department as string) || "Staff" },
      ...guests.map((g) => ({
        code: g.code as string,
        name: g.name as string,
        line: g.kind === "child" ? `Child (${g.age}) of ${staff.name} (${staff.code})` : `Guest of ${staff.name} (${staff.code})`,
      })),
    ].map(async (b) => ({
      ...b,
      qr: await QRCode.toString(b.code, { type: "svg", margin: 0, errorCorrectionLevel: "M" }),
    })),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="space-y-2">
          <Eyebrow>Print view</Eyebrow>
          <h1 className="font-pt_sans text-3xl font-bold sm:text-4xl">Badges for {staff.name}</h1>
          <p className="text-ink-muted">{badges.length} badge{badges.length === 1 ? "" : "s"}. The QR code holds the code; scanning it leads back to the host.</p>
        </div>
        <PrintButton />
      </div>

      <div className="grid gap-5 sm:grid-cols-2 print:grid-cols-2 print:gap-3">
        {badges.map((b) => (
          <article
            key={b.code}
            className="break-inside-avoid border-2 border-black bg-white shadow-brutal-sm print:shadow-none"
          >
            <BrandStripe />
            <div className="flex items-center gap-4 p-5">
              <div className="min-w-0 flex-1">
                <Logo className="h-7 w-auto" />
                <p className="mt-3 font-inter text-4xl font-bold tracking-wider">{b.code}</p>
                <p className="mt-1 truncate font-inter text-lg font-bold">{b.name}</p>
                <p className="truncate text-sm text-ink-muted">{b.line}</p>
              </div>
              <div className="size-24 shrink-0 sm:size-28" dangerouslySetInnerHTML={{ __html: b.qr }} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
