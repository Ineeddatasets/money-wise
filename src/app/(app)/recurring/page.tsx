import type { Metadata } from "next";
import { Pause, Play, Repeat, Trash } from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";
import { db } from "@/lib/db";
import { deleteRule, toggleRule, trackSubscription } from "@/app/actions/recurring";
import { detectSubscriptions } from "@/lib/analytics";
import { loadTransactions } from "@/lib/facts";
import { addDays, formatDate, parseISODate, toISODate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { loadPageUser } from "@/lib/page";
import { Card, CardHeader, EmptyState, PageHeader, buttonClass, cn } from "@/components/ui";
import { ConfirmButton } from "@/components/action-form";
import { RecurringForm } from "@/components/recurring-form";

export const metadata: Metadata = { title: "Recurring" };

export default async function RecurringPage() {
  const { user, today } = await loadPageUser();
  const todayDate = parseISODate(today);
  const [rules, categories, history] = await Promise.all([
    db.recurringRule.findMany({
      where: { userId: user.id },
      include: { category: { select: { name: true, icon: true } } },
      orderBy: [{ active: "desc" }, { nextDate: "asc" }],
    }),
    db.category.findMany({ where: { userId: user.id, archived: false }, orderBy: { name: "asc" } }),
    loadTransactions(user.id, addDays(todayDate, -130), addDays(todayDate, 1)),
  ]);
  const detected = detectSubscriptions(history, todayDate);
  const c = user.currency;

  const monthlyOut = rules
    .filter((r) => r.active && r.type === "expense")
    .reduce((s, r) => s + (r.frequency === "weekly" ? Math.round((r.amount * 52) / 12) : r.amount), 0);
  const monthlyIn = rules
    .filter((r) => r.active && r.type === "income")
    .reduce((s, r) => s + (r.frequency === "weekly" ? Math.round((r.amount * 52) / 12) : r.amount), 0);

  return (
    <div>
      <PageHeader
        title="Recurring"
        subtitle={`Rent, subscriptions and allowance are logged for you. About ${formatMoney(monthlyIn, c)} in and ${formatMoney(monthlyOut, c)} out each month.`}
      />
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          {detected.length > 0 && (
            <Card className="border-warning/50">
              <CardHeader
                title="Repeating charges you aren't tracking"
                subtitle="These charge about the same amount every month. Forgotten subscriptions often hide here."
              />
              <ul className="divide-y divide-line">
                {detected.map((s) => (
                  <li key={s.merchant} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-medium text-ink">{s.merchant}</p>
                      <p className="text-xs text-muted">
                        {formatMoney(s.amount, c)} a month, {s.occurrences} months in a row. Last charged {formatDate(s.lastDate)}.
                      </p>
                    </div>
                    <form action={trackSubscription}>
                      <input type="hidden" name="merchant" value={s.merchant} />
                      <input type="hidden" name="categoryId" value={s.categoryId} />
                      <input type="hidden" name="amount" value={s.amount} />
                      <input type="hidden" name="lastDate" value={toISODate(s.lastDate)} />
                      <button type="submit" className={buttonClass.secondary}>
                        Track as recurring
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted">Not using one? Cancel it with the provider, then you&apos;ll stop seeing it here.</p>
            </Card>
          )}

          <Card>
            <CardHeader title="Your recurring items" />
            {rules.length === 0 ? (
              <EmptyState icon={Repeat} title="Nothing recurring yet">
                Add your allowance or salary, rent and subscriptions so they log themselves.
              </EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {rules.map((r) => (
                  <li key={r.id} className={cn("flex items-center gap-3 py-3", !r.active && "opacity-60")}>
                    <CategoryIcon name={r.category.name} emoji={r.category.icon} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{r.note}</p>
                      <p className="text-xs text-muted">
                        {r.frequency === "weekly" ? "Weekly" : "Monthly"}, {r.active ? `next on ${formatDate(r.nextDate, "long")}` : "paused"}
                      </p>
                    </div>
                    <span className={cn("tabular text-sm font-medium", r.type === "income" ? "text-good-text" : "text-ink")}>
                      {r.type === "income" ? "+" : "−"}
                      {formatMoney(r.amount, c)}
                    </span>
                    <form action={toggleRule}>
                      <input type="hidden" name="id" value={r.id} />
                      <button type="submit" className={buttonClass.ghost} title={r.active ? "Pause" : "Resume"} aria-label={r.active ? "Pause" : "Resume"}>
                        {r.active ? <Pause className="size-4" /> : <Play className="size-4" />}
                      </button>
                    </form>
                    <ConfirmButton
                      action={deleteRule}
                      fields={{ id: r.id }}
                      confirmText={`Stop tracking “${r.note}”? Past transactions stay.`}
                      title="Delete"
                    >
                      <Trash className="size-4" />
                    </ConfirmButton>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <Card className="h-fit lg:col-span-2">
          <CardHeader title="Add recurring item" />
          <RecurringForm categories={categories} today={today} />
        </Card>
      </div>
    </div>
  );
}
