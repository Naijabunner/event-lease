import Image from "next/image";

/* -------------------------------------------------------------------------- */
/*                 Onealpha Group wordmark (same files as the website)          */
/* -------------------------------------------------------------------------- */

export function Logo({ inverted, className = "h-10 w-auto" }: { inverted?: boolean; className?: string }) {
  return inverted ? (
    <Image src="/logo-white.png" alt="Onealpha Group" width={852} height={291} priority className={`self-start object-contain object-left ${className}`} />
  ) : (
    <Image src="/logo.png" alt="Onealpha Group" width={864} height={328} priority className={`self-start object-contain object-left ${className}`} />
  );
}
