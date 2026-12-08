"use client";

import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { ChevronRight, X } from "lucide-react";
import { twMerge } from "tailwind-merge";

/* -------------------------------------------------------------------------- */
/*     UI kit in the onealpha-group-website style: square corners, black       */
/*     & white, 2px borders, hard offset shadows. Tap targets stay ≥ 48px.      */
/* -------------------------------------------------------------------------- */

/** Joins classes and lets later Tailwind utilities override earlier ones (like the website's `cn`). */
export function cx(...classes: (string | false | null | undefined)[]) {
  return twMerge(classes.filter(Boolean).join(" "));
}

type Variant = "primary" | "danger" | "outline" | "ghost";
type Size = "lg" | "md" | "sm";

const heights: Record<Size, string> = { lg: "h-14", md: "h-12", sm: "h-10" };

/**
 * Primary/danger use the website's CustomButton look: a coloured bar with a white
 * square chevron box on the right. Outline and ghost are quieter, square buttons.
 */
export function Button({
  variant = "primary",
  size = "md",
  loading,
  chevron,
  className,
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  /** Show the white chevron box (defaults to true for primary/danger). */
  chevron?: boolean;
}) {
  const filled = variant === "primary" || variant === "danger";
  const showChevron = chevron ?? filled;
  const base = cx(
    "inline-flex shrink-0 select-none items-center gap-2 font-bold transition-transform duration-150",
    "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black",
    "enabled:hover:scale-[1.03] enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40",
    heights[size],
    size === "lg" ? "text-base" : "text-sm",
  );

  if (filled) {
    const color = variant === "danger" ? "bg-accent-orange border-accent-orange" : "bg-black border-black";
    return (
      <button
        {...props}
        disabled={disabled || loading}
        className={cx(base, "justify-between border-2 text-white", color, showChevron ? "pl-4" : "justify-center px-4", className)}
      >
        <span className="flex min-w-0 flex-1 items-center justify-center gap-2 pr-1 text-center">
          {loading && <Spinner />}
          {children}
        </span>
        {showChevron && (
          <span className="flex aspect-square items-center justify-center self-stretch bg-white text-black">
            <ChevronRight className="size-5" aria-hidden />
          </span>
        )}
      </button>
    );
  }

  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={cx(
        base,
        "justify-center px-4",
        variant === "outline" ? "border-2 border-black bg-white text-black hover:bg-black hover:text-white" : "text-ink-muted hover:bg-black/5 hover:text-black",
        className,
      )}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx("inline-block size-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent", className)}
    />
  );
}

type Tone = "neutral" | "success" | "info" | "warning" | "danger" | "dark";
const tones: Record<Tone, string> = {
  neutral: "border-black/15 bg-white text-gray-500",
  success: "border-lease bg-success-soft text-success",
  info: "border-cargo bg-info-soft text-info",
  warning: "border-track bg-warning-soft text-warning",
  danger: "border-accent-orange bg-danger-soft text-danger",
  dark: "border-black bg-black text-white",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap border px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase", tones[tone])}>
      {children}
    </span>
  );
}

export function StatusBadge({ checkedIn }: { checkedIn: boolean }) {
  return checkedIn ? <Badge tone="success">✓ Checked in</Badge> : <Badge>Not arrived</Badge>;
}

export function CodeChip({ code, large }: { code: string; large?: boolean }) {
  return (
    <span
      className={cx(
        "inline-block shrink-0 self-start whitespace-nowrap bg-black font-inter font-bold tracking-wider text-white tabular-nums",
        large ? "px-3 py-1.5 text-xl sm:text-2xl" : "px-2 py-0.5 text-sm",
      )}
    >
      {code}
    </span>
  );
}

/** White panel. `brutal` adds the website's black border + hard offset shadow. */
export function Card({ className, brutal, children }: { className?: string; brutal?: boolean; children: ReactNode }) {
  return (
    <div className={cx("bg-white", brutal ? "border-2 border-black shadow-brutal-sm sm:shadow-brutal" : "border border-line", className)}>
      {children}
    </div>
  );
}

/** Small uppercase label used above headings across the website. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("text-xs font-semibold tracking-[0.18em] text-gray-500 uppercase", className)}>{children}</p>;
}

/** The four business-line colours as a stripe (orange · cargo · track · lease). */
export function BrandStripe({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cx("grid h-1.5 grid-cols-4", className)}>
      <span className="bg-accent-orange" />
      <span className="bg-cargo" />
      <span className="bg-track" />
      <span className="bg-lease" />
    </div>
  );
}

/** Bottom sheet on phones, centred brutal panel on larger screens. */
export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.querySelector<HTMLElement>("input, textarea, button[data-autofocus]")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal aria-label={title}>
      <button aria-label="Close" className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        ref={panel}
        className="relative max-h-[90dvh] w-full overflow-y-auto border-t-2 border-black bg-white pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-md sm:border-2 sm:shadow-brutal"
      >
        <BrandStripe />
        <div className="flex items-start justify-between gap-4 px-5 pt-5">
          <h2 className="font-inter text-xl font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="-mt-2 -mr-2 flex size-10 items-center justify-center hover:bg-black/5">
            <X className="size-5" />
          </button>
        </div>
        <div className="px-5 pt-4">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold tracking-wider uppercase">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-muted">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "block w-full h-12 border-2 border-black/15 bg-white px-4 text-base font-medium outline-none transition placeholder:font-normal placeholder:text-gray-400 focus:border-black";
