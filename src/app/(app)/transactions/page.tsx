import Link from "next/link";
import type { Metadata } from "next";
import { Download, Pencil, ReceiptText, Repeat, Search, SearchX, Trash } from "lucide-react";
import { db } from "@/lib/db";
import { deleteTransaction } from "@/app/actions/transactions";
import { formatDate, monthRange } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { loadPageUser, pickMonth } from "@/lib/page";
import { Card, CardHeader, EmptyState, MonthSwitcher, PageHeader, buttonClass, cn, inputClass } from "@/components/ui";
import { ConfirmButton } from "@/components/action-form";
import { TransactionForm } from "@/components/transaction-form";
import { QuickAdd } from "@/components/quick-add";
import { CategoryIcon } from "@/components/category-icon";

export const metadata: Metadata = { title: "Transactions" };

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { user, today, currentMonth } = await loadPageUser();
  const sp = await searchParams;
  const month = pickMonth(sp.month, currentMonth);
  const { start, end } = monthRange(month);
  const q = (sp.q ?? "").trim().slice(0, 60);
  const type = sp.type === "income" || sp.type === "expense" ? sp.type : undefined;
  const categoryId = sp.category || undefined;

  const [categories, txs] = await Promise.all([
    db.category.findMany({ where: { userId: user.id }, orderBy: [{ type: "desc" }, { name: "asc" }] }),
    db.transaction.findMany({
      where: {
        userId: user.id,
        date: { gte: start, lt: end },
        type,
        categoryId,
        // Postgres string matching is case-sensitive unless asked otherwise.
        ...(q ? { OR: [{ merchant: { contains: q, mode: "insensitive" } }, { note: { contains: q, mode: "insensitive" } }] } : {}),
      },
      include: { category: { select: { name: true, icon: true } } },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
  ]);

  const income = txs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expenses = txs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const byDate = new Map<string, typeof txs>();
  for (const t of txs) {
    const key = t.date.toISOString().slice(0, 10);
    byDate.set(key, [...(byDate.get(key) ?? []), t]);
  }
  const filtered = Boolean(q || type || categoryId);
  const c = user.currency;

  return (
    <div>
      <PageHeader
        title="Transactions"
        subtitle={`${formatMoney(income, c)} in and ${formatMoney(expenses, c)} out across ${txs.length} ${filtered ? "matching " : ""}transactions.`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <a href={`/api/export?month=${month}`} className={buttonClass.secondary}>
              <Download className="size-4" aria-hidden /> Export CSV
            </a>
            <MonthSwitcher month={month} path="/transactions" currentMonth={currentMonth} />
          </div>
        }
      />

      {sp.saved && (
        <p className="mb-5 rounded-xl bg-good-soft px-4 py-2.5 text-sm text-good-text" role="status">
          Transaction updated.
        </p>
      )}

      <div className="mb-6">
        <QuickAdd currency={c} />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <form className="mb-6 flex flex-wrap gap-2" role="search">
            <input type="hidden" name="month" value={month} />
            <div className="relative min-w-44 flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input name="q" defaultValue={q} placeholder="Search notes and places" aria-label="Search notes and places" className={cn(inputClass, "pl-10")} />
            </div>
            <select name="type" defaultValue={type ?? ""} aria-label="Type" className={cn(inputClass, "w-auto")}>
              <option value="">All types</option>
              <option value="expense">Expenses</option>
              <option value="income">Income</option>
            </select>
            <select name="category" defaultValue={categoryId ?? ""} aria-label="Category" className={cn(inputClass, "w-auto")}>
              <option value="">All categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <button type="submit" className={buttonClass.secondary}>
              Filter
            </button>
            {filtered && (
              <Link href={`/transactions?month=${month}`} className={buttonClass.ghost}>
                Clear
              </Link>
            )}
          </form>

          {txs.length === 0 ? (
            <EmptyState icon={filtered ? SearchX : ReceiptText} title={filtered ? "Nothing matches those filters" : "No transactions this month"}>
              {filtered ? "Try clearing the filters." : "Use quick add above to log your first one."}
            </EmptyState>
          ) : (
            <div className="space-y-7">
              {[...byDate.entries()].map(([date, items]) => {
                const dayTotal = items.reduce((s, t) => s + (t.type === "expense" ? t.amount : 0), 0);
                return (
                  <section key={date}>
                    <div className="mb-1 flex items-baseline justify-between px-1">
                      <h3 className="text-sm font-medium text-ink">{formatDate(items[0].date, "long")}</h3>
                      {dayTotal > 0 && <span className="tabular text-xs text-muted">{formatMoney(dayTotal, c)} spent</span>}
                    </div>
                    <ul>
                      {items.map((t) => (
                        <li key={t.id} className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-surface-2/60">
                          <CategoryIcon name={t.category.name} emoji={t.category.icon} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[15px] font-medium text-ink">{t.merchant || t.note || t.category.name}</p>
                            <p className="flex items-center gap-1.5 truncate text-xs text-muted">
                              {t.category.name}
                              {t.recurringId && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-1.5 py-px">
                                  <Repeat className="size-3" aria-hidden /> recurring
                                </span>
                              )}
                              {t.note && t.note !== t.merchant && <span className="truncate">{t.note}</span>}
                            </p>
                          </div>
                          <span className={cn("tabular shrink-0 text-[15px] font-medium", t.type === "income" ? "text-good-text" : "text-ink")}>
                            {t.type === "income" ? "+" : "-"}
                            {formatMoney(t.amount, c)}
                          </span>
                          <div className="flex shrink-0 items-center opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                            <Link href={`/transactions/${t.id}`} className={buttonClass.ghost} aria-label="Edit" title="Edit">
                              <Pencil className="size-4" />
                            </Link>
                            <ConfirmButton action={deleteTransaction} fields={{ id: t.id }} confirmText="Delete this transaction?" title="Delete">
                              <Trash className="size-4" />
                            </ConfirmButton>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="lg:sticky lg:top-10 lg:col-span-4">
          <CardHeader title="Add with details" subtitle="For past dates or when you want to pick the category yourself." />
          <TransactionForm categories={categories.filter((cat) => !cat.archived)} today={today} />
        </Card>
      </div>
    </div>
  );
}
