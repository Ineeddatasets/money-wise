import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  ArrowUpRight,
  CircleAlert,
  CircleCheck,
  Info,
  Lightbulb,
  ListChecks,
  ReceiptText,
  Sprout,
  Target,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { db } from "@/lib/db";
import { buildMonthFacts, cumulativeSeries, sixMonthSeries } from "@/lib/facts";
import { buildAlerts, type Alert } from "@/lib/alerts";
import { addDays, monthLabel, parseISODate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { parseReport } from "@/lib/insights";
import { greeting, loadPageUser, pickMonth } from "@/lib/page";
import { Card, CardHeader, Delta, EmptyState, MonthSwitcher, buttonClass, cn, linkClass } from "@/components/ui";
import { QuickAdd } from "@/components/quick-add";
import { SpendingList } from "@/components/spending-list";
import { CumulativeChart, IncomeExpenseChart } from "@/components/charts";
import { BudgetMeter, GoalMeter } from "@/components/meters";
import { GenerateInsightButton } from "@/components/generate-insight";
import { Avatar } from "@/components/avatar";

export const metadata: Metadata = { title: "Dashboard" };

const TONE: Record<Alert["tone"], { Icon: typeof Info; className: string; label: string }> = {
  critical: { Icon: CircleAlert, className: "bg-critical-soft text-critical-text", label: "Alert" },
  warning: { Icon: TriangleAlert, className: "bg-warning-soft text-warning-text", label: "Heads up" },
  info: { Icon: Info, className: "bg-surface-2 text-ink-2", label: "Note" },
};

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { user, today, currentMonth } = await loadPageUser();
  const sp = await searchParams;
  const month = pickMonth(sp.month, currentMonth);
  const facts = await buildMonthFacts(user, month);
  const c = user.currency;

  const [insight, upcoming, counts] = await Promise.all([
    db.insight.findUnique({ where: { userId_month: { userId: user.id, month } } }),
    month === currentMonth
      ? db.recurringRule.findMany({
          where: { userId: user.id, active: true, nextDate: { lte: addDays(parseISODate(today), 3) } },
          orderBy: { nextDate: "asc" },
        })
      : Promise.resolve([]),
    Promise.all([
      db.transaction.count({ where: { userId: user.id } }),
      db.budget.count({ where: { userId: user.id } }),
      db.goal.count({ where: { userId: user.id } }),
      db.recurringRule.count({ where: { userId: user.id } }),
    ]),
  ]);
  const report = insight ? parseReport(insight.report) : null;
  const alerts = buildAlerts(facts, upcoming);
  const pace = cumulativeSeries(facts);
  const t = facts.totals;
  const [txCount, budgetCount, goalCount, ruleCount] = counts;
  const setup = [
    { done: txCount > 0, label: "Log your first expense", hint: "Quick add understands “Jollibee 189”.", href: "/transactions", Icon: ReceiptText },
    { done: budgetCount > 0, label: "Set a budget", hint: "Start with Food and Transport.", href: "/budgets", Icon: Wallet },
    { done: goalCount > 0, label: "Create a savings goal", hint: "Like a new laptop by June.", href: "/goals", Icon: Target },
    { done: ruleCount > 0, label: "Add recurring items", hint: "Allowance, rent, subscriptions.", href: "/recurring", Icon: ListChecks },
  ];
  const setupLeft = setup.filter((s) => !s.done).length;
  const dateLine = parseISODate(today).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

  return (
    <div className="space-y-6">
      <div className="rise flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            href="/settings"
            className="rounded-full ring-4 ring-surface shadow-card focus-visible:outline-none focus-visible:ring-accent-soft"
            title={user.avatarUrl ? "Change profile picture" : "Add a profile picture"}
          >
            <Avatar name={user.name} src={user.avatarUrl} size={56} />
          </Link>
          <div>
            <p className="text-sm text-muted">{dateLine}</p>
            <h1 className="t-display mt-0.5 text-ink">
              {greeting(user.timezone)}, {user.name.split(" ")[0]}
            </h1>
          </div>
        </div>
        <MonthSwitcher month={month} path="/dashboard" currentMonth={currentMonth} />
      </div>

      <div className="rise" style={{ "--i": 1 } as React.CSSProperties}>
        <QuickAdd currency={c} />
      </div>

      {setupLeft > 0 && (
        <Card className="rise" >
          <CardHeader title="Set up Money Wise" subtitle={`${4 - setupLeft} of 4 done. Each step makes the coach smarter.`} />
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {setup.map((s) => (
              <li key={s.label}>
                <Link
                  href={s.href}
                  className={cn(
                    "press flex h-full items-start gap-3 rounded-2xl border p-4 transition-colors",
                    s.done ? "border-transparent bg-surface-2/60" : "border-line-strong hover:border-accent",
                  )}
                >
                  {s.done ? (
                    <CircleCheck className="mt-0.5 size-5 shrink-0 text-good-text" aria-label="Done" />
                  ) : (
                    <s.Icon className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
                  )}
                  <span>
                    <span className={cn("block text-sm font-medium", s.done ? "text-muted line-through" : "text-ink")}>{s.label}</span>
                    {!s.done && <span className="mt-0.5 block text-xs text-muted">{s.hint}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="rise lg:col-span-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="t-label">{facts.inProgress ? `Spent in ${monthLabel(month, "short")} so far` : `Spent in ${monthLabel(month)}`}</p>
              <p className="t-figure-xl mt-2 text-ink">{formatMoney(t.expenses, c)}</p>
              <div className="mt-3">
                <Delta value={facts.expenseChange} goodWhen="down" suffix={facts.inProgress ? "vs the same days last month" : "vs last month"} />
              </div>
            </div>
            <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-2xl bg-line md:w-[340px]">
              {[
                { label: "Income", value: formatMoney(t.income, c) },
                { label: "Net saved", value: formatMoney(t.net, c), bad: t.net < 0 },
                { label: "Savings rate", value: t.savingsRate === null ? "No income" : `${t.savingsRate}%`, bad: (t.savingsRate ?? 0) < 0 },
              ].map((s) => (
                <div key={s.label} className="bg-surface px-3 py-3 first:pl-0 md:bg-surface-2/50 md:first:pl-3">
                  <dt className="text-xs text-muted">{s.label}</dt>
                  <dd className={cn("tabular mt-1 truncate text-[15px] font-semibold", s.bad ? "text-critical-text" : "text-ink")}>{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="mt-6">
            {pace.some((p) => (p.current ?? 0) > 0 || (p.previous ?? 0) > 0) ? (
              <CumulativeChart
                data={pace}
                currency={c}
                currentLabel={monthLabel(month, "short")}
                previousLabel={monthLabel(facts.previousMonth, "short")}
                height={200}
              />
            ) : (
              <p className="rounded-2xl bg-surface-2/60 px-4 py-8 text-center text-sm text-muted">
                Your spending pace shows up here once you log a few expenses.
              </p>
            )}
          </div>
        </Card>

        <section className="rise relative flex flex-col overflow-hidden rounded-[20px] bg-accent p-6 text-accent-ink shadow-pop lg:col-span-4" style={{ "--i": 2 } as React.CSSProperties}>
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-white/10 blur-2xl" />
          <p className="relative flex items-center gap-2 text-sm font-medium opacity-90">
            <Lightbulb className="size-4" aria-hidden /> Your coach
          </p>
          {report ? (
            <>
              <p className="t-title relative mt-4 flex-1">{report.headline}</p>
              {report.actions[0] && <p className="relative mt-4 text-sm leading-relaxed opacity-85">Next step: {report.actions[0]}</p>}
              <Link
                href={`/insights?month=${month}`}
                className="press relative mt-6 inline-flex items-center gap-2 self-start rounded-xl bg-accent-ink/95 px-4 py-2.5 text-sm font-medium text-accent hover:bg-accent-ink"
              >
                Read the report <ArrowRight className="size-4" aria-hidden />
              </Link>
            </>
          ) : (
            <>
              <p className="t-title relative mt-4 flex-1">Get a plain-language read on {monthLabel(month)}.</p>
              <p className="relative mt-3 text-sm leading-relaxed opacity-85">What went well, what to watch, and one thing to try next.</p>
              <div className="relative mt-6 [&_button]:bg-accent-ink [&_button]:text-accent [&_button:hover]:bg-accent-ink/90">
                <GenerateInsightButton month={month} />
              </div>
            </>
          )}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {alerts.length > 0 && (
          <Card className="reveal lg:col-span-5">
            <CardHeader title="Worth a look" subtitle={`${alerts.length} ${alerts.length === 1 ? "thing" : "things"} to check`} />
            <ul className="-mx-2 space-y-1">
              {alerts.map((a) => {
                const tone = TONE[a.tone];
                const body = (
                  <>
                    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", tone.className)}>
                      <tone.Icon className="size-4" aria-label={tone.label} />
                    </span>
                    <span className="flex-1 pt-1 text-sm leading-snug text-ink">{a.text}</span>
                    {a.href && <ArrowUpRight className="mt-1.5 size-4 shrink-0 text-muted transition-colors group-hover:text-ink" aria-hidden />}
                  </>
                );
                return (
                  <li key={a.id}>
                    {a.href ? (
                      <Link href={a.href} className="group flex items-start gap-3 rounded-xl p-2 transition-colors hover:bg-surface-2/70">
                        {body}
                      </Link>
                    ) : (
                      <div className="flex items-start gap-3 p-2">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
        <Card className={cn("reveal", alerts.length ? "lg:col-span-7" : "lg:col-span-12")}>
          <CardHeader
            title="Budgets"
            subtitle={monthLabel(month)}
            action={
              <Link href={`/budgets?month=${month}`} className={cn(linkClass, "text-sm")}>
                Manage
              </Link>
            }
          />
          {facts.budgets.length ? (
            <div className="space-y-5">
              {facts.budgets.slice(0, 5).map((b) => (
                <BudgetMeter key={b.categoryId} budget={b} currency={c} />
              ))}
            </div>
          ) : (
            <EmptyState icon={Wallet} title="No budgets yet">
              <Link href={`/budgets?month=${month}`} className={linkClass}>
                Set a limit
              </Link>{" "}
              for categories like Food and Transport.
            </EmptyState>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="reveal lg:col-span-7">
          <CardHeader title="Where your money went" subtitle={facts.comparisonBasis} />
          {facts.categories.some((x) => x.amount > 0) ? (
            <SpendingList categories={facts.categories} currency={c} />
          ) : (
            <EmptyState icon={ReceiptText} title="No spending logged yet">
              Add an expense with quick add to see where your money goes.
            </EmptyState>
          )}
        </Card>
        <Card className="reveal lg:col-span-5">
          <CardHeader title="Income and expenses" subtitle="Last 6 months" />
          <IncomeExpenseChart data={sixMonthSeries(facts.history, month)} currency={c} />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="reveal">
          <CardHeader
            title="Savings goals"
            action={
              <Link href="/goals" className={cn(linkClass, "text-sm")}>
                All goals
              </Link>
            }
          />
          {facts.goals.length ? (
            <div className="space-y-6">
              {facts.goals.slice(0, 3).map((g) => (
                <GoalMeter key={g.id} goal={g} currency={c} compact />
              ))}
            </div>
          ) : (
            <EmptyState icon={Target} title="No goals yet">
              <Link href="/goals" className={linkClass}>
                Create one
              </Link>
              , like a new laptop by June.
            </EmptyState>
          )}
        </Card>
        <Card className="reveal">
          <CardHeader title="Challenges for you" subtitle="Sized from your own spending" />
          {facts.challenges.length ? (
            <ul className="space-y-3">
              {facts.challenges.slice(0, 3).map((ch) => (
                <li key={ch.id} className="flex items-start justify-between gap-4 rounded-2xl bg-surface-2/60 p-4">
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium text-ink">{ch.title}</p>
                    {ch.goalImpact && (
                      <p className="mt-1 text-sm text-ink-2">
                        Reach {ch.goalImpact.goalName} about {ch.goalImpact.weeksSooner} week{ch.goalImpact.weeksSooner === 1 ? "" : "s"} sooner.
                      </p>
                    )}
                    {ch.assumption && <p className="mt-1 text-xs text-muted">{ch.assumption}</p>}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-display text-lg font-semibold tracking-tight text-good-text">{formatMoney(ch.savings, c)}</p>
                    <p className="text-xs text-muted">{ch.period === "month" ? "a month" : "once"}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Sprout} title="No challenges yet">
              Log a few weeks of spending and the coach will suggest some.
            </EmptyState>
          )}
        </Card>
      </div>
    </div>
  );
}
