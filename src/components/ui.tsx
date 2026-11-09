// Small presentational building blocks shared across pages (server-safe).
import Link from "next/link";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import { addMonths, monthLabel } from "@/lib/dates";

export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

// Shape rule: containers 20px, controls 12px, chips full pill.
export const inputClass =
  "w-full rounded-xl border border-line-strong bg-surface px-3.5 py-2.5 text-[15px] text-ink placeholder:text-muted transition-colors focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent-soft";

export const buttonClass = {
  primary:
    "press inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-button px-4 py-2.5 text-sm font-medium text-button-ink hover:bg-button-hover disabled:opacity-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-soft",
  secondary:
    "press inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-line-strong bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-2 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-soft",
  ghost:
    "press inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-sm text-ink-2 hover:bg-surface-2 hover:text-ink disabled:opacity-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-soft",
  danger:
    "press inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-sm text-critical-text hover:bg-critical-soft disabled:opacity-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-critical-soft",
};

export const linkClass = "font-medium text-accent-text underline-offset-4 hover:underline";

export function Card({ className, children, id }: { className?: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className={cn("rounded-[20px] border border-line bg-surface p-5 shadow-card sm:p-6", className)}>
      {children}
    </section>
  );
}

export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="t-heading text-ink">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 max-w-2xl">
        <h1 className="t-display text-ink">{title}</h1>
        {subtitle && <p className="mt-2 text-[15px] text-ink-2">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Label({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="t-label mb-1.5 block">
      {children}
    </label>
  );
}

export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl bg-surface-2/60 px-6 py-10 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-surface text-ink-2 shadow-card">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="t-heading mt-3 text-ink">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-ink-2">{children}</div>}
    </div>
  );
}

/** Previous/next month links that keep the current path. */
export function MonthSwitcher({ month, path, currentMonth }: { month: string; path: string; currentMonth: string }) {
  const prev = addMonths(month, -1);
  const next = addMonths(month, 1);
  const arrow = "flex size-9 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink";
  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-line bg-surface p-1 shadow-card">
      <Link href={`${path}?month=${prev}`} className={arrow} aria-label={`Show ${monthLabel(prev)}`}>
        <ChevronLeft className="size-4" />
      </Link>
      <span className="min-w-32 px-1 text-center text-sm font-medium text-ink">{monthLabel(month)}</span>
      {next <= currentMonth ? (
        <Link href={`${path}?month=${next}`} className={arrow} aria-label={`Show ${monthLabel(next)}`}>
          <ChevronRight className="size-4" />
        </Link>
      ) : (
        <span className={cn(arrow, "pointer-events-none opacity-25")} aria-hidden>
          <ChevronRight className="size-4" />
        </span>
      )}
    </div>
  );
}

export function Delta({
  value,
  goodWhen,
  suffix = "vs last month",
}: {
  value: number | null;
  goodWhen: "up" | "down";
  suffix?: string;
}) {
  if (value === null) return <span className="text-xs text-muted">No comparison yet</span>;
  if (value === 0) return <span className="text-xs text-muted">Same as last month</span>;
  const up = value > 0;
  const good = (up && goodWhen === "up") || (!up && goodWhen === "down");
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <span
        className={cn(
          "rounded-full px-1.5 py-0.5 font-medium",
          good ? "bg-good-soft text-good-text" : "bg-critical-soft text-critical-text",
        )}
      >
        {up ? "+" : "-"}
        {Math.abs(value)}%
      </span>
      {suffix}
    </span>
  );
}
