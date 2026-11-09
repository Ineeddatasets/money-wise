// Spending by category as a ranked bar list: one hue, exact values beside every bar,
// and the change against last month. Reads as both a chart and a table.
import type { CategoryChange } from "@/lib/analytics";
import { formatMoney } from "@/lib/money";
import { CategoryIcon } from "./category-icon";
import { cn } from "./ui";

export function SpendingList({
  categories,
  currency,
  limit = 7,
}: {
  categories: CategoryChange[];
  currency: string;
  limit?: number;
}) {
  const rows = categories.filter((c) => c.amount > 0);
  const shown = rows.slice(0, limit);
  const rest = rows.slice(limit);
  const otherTotal = rest.reduce((s, c) => s + c.amount, 0);
  const max = Math.max(1, ...shown.map((c) => c.amount), otherTotal);

  return (
    <ul className="space-y-4">
      {shown.map((c) => (
        <li key={c.categoryId} className="flex items-center gap-3">
          <CategoryIcon name={c.name} emoji={c.icon} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate text-ink">{c.name}</span>
              <span className="tabular shrink-0">
                <span className="font-medium text-ink">{formatMoney(c.amount, currency)}</span>
                <span className="ml-2 inline-block w-8 text-right text-muted">{c.share}%</span>
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full">
                <div className="h-full rounded-full bg-series-1" style={{ width: `${(c.amount / max) * 100}%` }} />
              </div>
              <ChangeTag change={c.change} previous={c.previous} />
            </div>
          </div>
        </li>
      ))}
      {rest.length > 0 && (
        <li className="flex justify-between pl-10 text-sm text-muted">
          <span>
            {rest.length} more {rest.length === 1 ? "category" : "categories"}
          </span>
          <span className="tabular">{formatMoney(otherTotal, currency)}</span>
        </li>
      )}
    </ul>
  );
}

function ChangeTag({ change, previous }: { change: number | null; previous: number }) {
  const base = "tabular w-12 shrink-0 text-right text-xs";
  if (previous === 0) return <span className={cn(base, "text-muted")}>new</span>;
  if (change === null || change === 0) return <span className={cn(base, "text-muted")}>same</span>;
  return (
    <span
      className={cn(base, "font-medium", change > 0 ? "text-critical-text" : "text-good-text")}
      title="Change vs the same period last month"
    >
      {change > 0 ? "+" : "-"}
      {Math.abs(change)}%
    </span>
  );
}
