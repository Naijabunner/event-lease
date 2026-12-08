import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { BrandStripe } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 p-6 text-center">
      <p className="font-pt_sans text-8xl font-bold">404</p>
      <BrandStripe className="w-40" />
      <p className="text-ink-muted">That page or person could not be found.</p>
      <Link href="/" className="flex h-12 items-center gap-2 bg-black pl-4 text-sm font-bold text-white transition-transform hover:scale-[1.03]">
        Back to search
        <span className="flex size-12 items-center justify-center border-2 border-black bg-white text-black">
          <ChevronRight className="size-5" />
        </span>
      </Link>
    </div>
  );
}
