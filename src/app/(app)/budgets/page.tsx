import type { Metadata } from "next";
import { Copy } from "lucide-react";
import { db } from "@/lib/db";
import { copyBudgets } from "@/app/actions/budgets";
import { inMonth } from "@/lib/analytics";
import { loadBudgetStatuses, loadTransactions } from "@/lib/facts";
import { monthLabel, monthRange } from "@/lib/dates";
import { formatMoney, toMajor } from "@/lib/money";
import { loadPageUser, pickMonth } from "@/lib/page";
import { Card, MonthSwitcher, PageHeader, buttonClass } from "@/components/ui";
import { BudgetMeter } from "@/components/meters";
import { BudgetInput } from "@/components/budget-row";
import { CategoryIcon } from "@/components/category-icon";

export const metadata: Metadata = { title: "Budgets" };

export default async function BudgetsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { user, today, currentMonth } = await loadPageUser();
  const month = pickMonth((await searchParams).month, currentMonth);
  const { start, end } = monthRange(month);

  const [categories, txs] = await Promise.all([
    db.category.findMany({ where: { userId: user.id, type: "expense", archived: false }, orderBy: { name: "asc" } }),
    loadTransactions(user.id, start, end),
  ]);
  const monthTxs = inMonth(txs, month);
  const statuses = await loadBudgetStatuses(user.id, month, monthTxs, today);
  const statusBy = new Map(statuses.map((s) => [s.categoryId, s]));
  const spentBy = new Map<string, number>();
  for (const t of monthTxs) if (t.type === "expense") spentBy.set(t.categoryId, (spentBy.get(t.categoryId) ?? 0) + t.amount);

  const totalLimit = statuses.reduce((s, b) => s + b.limit, 0);
  const totalSpent = statuses.reduce((s, b) => s + b.spent, 0);
  const c = user.currency;

  // Budgeted categories first (most used first), then the rest by spending.
  const ordered = [...categories].sort((a, b) => {
    const sa = statusBy.get(a.id);
    const sb = statusBy.get(b.id);
    if (sa && sb) return sb.pct - sa.pct;
    if (sa || sb) return sa ? -1 : 1;
    return (spentBy.get(b.id) ?? 0) - (spentBy.get(a.id) ?? 0);
  });

  return (
    <div>
      <PageHeader
        title="Budgets"
        subtitle={
          statuses.length
            ? `${formatMoney(totalSpent, c)} spent of ${formatMoney(totalLimit, c)} budgeted in ${monthLabel(month)}`
            : `Set a monthly limit for the categories you want to keep an eye on.`
        }
        action={<MonthSwitcher month={month} path="/budgets" currentMonth={currentMonth} />}
      />

      {statuses.length === 0 && (
        <form action={copyBudgets} className="mb-6">
          <input type="hidden" name="month" value={month} />
          <button type="submit" className={buttonClass.secondary}>
            <Copy className="size-4" aria-hidden /> Copy budgets from last month
          </button>
        </form>
      )}

      <Card className="p-0 sm:p-0">
        <ul className="divide-y divide-line">
          {ordered.map((cat) => {
            const status = statusBy.get(cat.id);
            const spent = spentBy.get(cat.id) ?? 0;
            return (
              <li key={cat.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:gap-8 sm:px-6">
                <div className="min-w-0 flex-1">
                  {status ? (
                    <BudgetMeter budget={status} currency={c} />
                  ) : (
                    <div className="flex items-center gap-3">
                      <CategoryIcon name={cat.name} emoji={cat.icon} />
                      <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
                        <span className="truncate text-[15px] font-medium text-ink">{cat.name}</span>
                        <span className="tabular shrink-0 text-sm text-muted">{formatMoney(spent, c)} spent, no budget</span>
                      </div>
                    </div>
                  )}
                </div>
                <BudgetInput
                  categoryId={cat.id}
                  categoryName={cat.name}
                  month={month}
                  limit={status ? String(toMajor(status.limit)) : ""}
                />
              </li>
            );
          })}
        </ul>
      </Card>
      <p className="mt-4 text-sm text-muted">Clear the amount and save to remove a budget. Budgets apply to one month, so copy them forward each month.</p>
    </div>
  );
}
