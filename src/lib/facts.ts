// Loads a user's data and runs the analytics engine over it.
import "server-only";
import { db } from "./db";
import type { CurrentUser } from "./auth";
import {
  budgetStatuses,
  buildChallenges,
  compareCategories,
  dailyCumulative,
  deliveryHabit,
  detectAnomalies,
  detectSubscriptions,
  inMonth,
  isOptionalSubscription,
  monthProgress,
  projectGoal,
  topMerchants,
  totals,
  weekdayPattern,
  type Anomaly,
  type BudgetStatus,
  type CategoryChange,
  type Challenge,
  type DeliveryHabit,
  type DetectedSubscription,
  type GoalProjection,
  type MerchantSpend,
  type Totals,
  type Tx,
  type WeekdayPattern,
} from "./analytics";
import { addMonths, daysInMonth, monthLabel, monthRange, parseISODate, todayISO } from "./dates";
import { isTxType } from "./categories";
import { pctChange } from "./money";

export async function loadTransactions(userId: string, start: Date, end: Date): Promise<Tx[]> {
  const rows = await db.transaction.findMany({
    where: { userId, date: { gte: start, lt: end } },
    include: { category: { select: { name: true, icon: true } } },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
  });
  return rows.map((r) => ({
    id: r.id,
    type: isTxType(r.type) ? r.type : "expense",
    amount: r.amount,
    date: r.date,
    categoryId: r.categoryId,
    categoryName: r.category.name,
    categoryIcon: r.category.icon,
    merchant: r.merchant,
    note: r.note,
    recurringId: r.recurringId,
  }));
}

export async function loadGoalProjections(userId: string, today: Date): Promise<GoalProjection[]> {
  const goals = await db.goal.findMany({
    where: { userId },
    include: { contributions: { select: { amount: true, date: true } } },
    orderBy: { createdAt: "asc" },
  });
  // Open goals first, nearest deadline first, goals without a deadline after those.
  const rank = (g: (typeof goals)[number]) => [g.completedAt ? 1 : 0, g.deadline?.getTime() ?? Number.MAX_SAFE_INTEGER];
  goals.sort((a, b) => {
    const [ca, da] = rank(a);
    const [cb, db_] = rank(b);
    return ca - cb || da - db_;
  });
  return goals.map((g) =>
    projectGoal(
      {
        id: g.id,
        name: g.name,
        icon: g.icon,
        targetAmount: g.targetAmount,
        savedAmount: g.savedAmount,
        deadline: g.deadline,
        createdAt: g.createdAt,
        contributions: g.contributions,
      },
      today,
    ),
  );
}

/** The goal the coach should talk about: the nearest deadline, else the oldest open goal. */
export function primaryGoal(goals: GoalProjection[]): GoalProjection | null {
  const open = goals.filter((g) => !g.completed);
  return (
    open.filter((g) => g.deadline).sort((a, b) => a.deadline!.getTime() - b.deadline!.getTime())[0] ?? open[0] ?? null
  );
}

export async function loadBudgetStatuses(userId: string, month: string, monthTxs: Tx[], today: string) {
  const budgets = await db.budget.findMany({
    where: { userId, month },
    include: { category: { select: { name: true, icon: true } } },
  });
  return budgetStatuses(
    budgets.map((b) => ({ categoryId: b.categoryId, categoryName: b.category.name, icon: b.category.icon, limit: b.limitAmount })),
    monthTxs,
    month,
    today,
  );
}

export type MonthFacts = {
  month: string;
  monthLabel: string;
  previousMonth: string;
  currency: string;
  today: string;
  inProgress: boolean;
  elapsedDays: number;
  daysInMonth: number;
  /** Describes what the month-over-month comparison covers, e.g. "Oct 1-24 vs Sep 1-24". */
  comparisonBasis: string;
  totals: Totals;
  previousTotals: Totals; // same span of the previous month
  expenseChange: number | null;
  incomeChange: number | null;
  categories: CategoryChange[];
  merchants: MerchantSpend[];
  weekday: WeekdayPattern;
  delivery: DeliveryHabit | null;
  budgets: BudgetStatus[];
  goals: GoalProjection[];
  primaryGoal: GoalProjection | null;
  anomalies: Anomaly[];
  subscriptions: DetectedSubscription[];
  challenges: Challenge[];
  transactionCount: number;
  /** Everything loaded (four months of history up to month end), for charts. */
  history: Tx[];
};

export async function buildMonthFacts(user: CurrentUser, month: string): Promise<MonthFacts> {
  const today = todayISO(user.timezone);
  const todayDate = parseISODate(today);
  const previousMonth = addMonths(month, -1);
  const history = await loadTransactions(user.id, monthRange(addMonths(month, -5)).start, monthRange(month).end);

  const current = inMonth(history, month).filter((t) => t.date <= todayDate);
  const { elapsedDays, fraction } = monthProgress(month, today);
  const inProgress = fraction > 0 && fraction < 1;

  // Compare like with like: mid-month, compare against the same days of last month.
  const previousAll = inMonth(history, previousMonth);
  const previous = inProgress ? previousAll.filter((t) => t.date.getUTCDate() <= elapsedDays) : previousAll;
  const shortCur = monthLabel(month, "short");
  const shortPrev = monthLabel(previousMonth, "short");
  const comparisonBasis = inProgress
    ? `${shortCur} 1-${elapsedDays} vs ${shortPrev} 1-${Math.min(elapsedDays, daysInMonth(previousMonth))}`
    : `${shortCur} vs ${shortPrev} (full months)`;

  const t = totals(current);
  const p = totals(previous);
  const categories = compareCategories(current, previous);
  const merchants = topMerchants(current, 6);
  const weekday = weekdayPattern(current, month, elapsedDays);
  const delivery = deliveryHabit(current, previous);
  const budgets = await loadBudgetStatuses(user.id, month, current, today);
  const goals = await loadGoalProjections(user.id, todayDate);
  const goal = primaryGoal(goals);
  const anomalies = detectAnomalies(current, history);
  const subscriptions = inProgress || month === today.slice(0, 7) ? detectSubscriptions(history, todayDate) : [];
  const challenges = buildChallenges({
    delivery,
    categories,
    merchants,
    weekday,
    subscriptions,
    anomalies,
    monthExpenses: t.expenses,
    goal,
  });

  return {
    month,
    monthLabel: monthLabel(month),
    previousMonth,
    currency: user.currency,
    today,
    inProgress,
    elapsedDays,
    daysInMonth: daysInMonth(month),
    comparisonBasis,
    totals: t,
    previousTotals: p,
    expenseChange: pctChange(t.expenses, p.expenses),
    incomeChange: pctChange(t.income, p.income),
    categories,
    merchants,
    weekday,
    delivery,
    budgets,
    goals,
    primaryGoal: goal,
    anomalies,
    subscriptions,
    challenges,
    transactionCount: current.length,
    history,
  };
}

// ---------------------------------------------------------------- dashboard extras

export type MonthBar = { month: string; label: string; income: number; expenses: number };

export function sixMonthSeries(history: Tx[], month: string): MonthBar[] {
  const out: MonthBar[] = [];
  for (let i = 5; i >= 0; i--) {
    const m = addMonths(month, -i);
    const t = totals(inMonth(history, m));
    out.push({ month: m, label: monthLabel(m, "short"), income: t.income, expenses: t.expenses });
  }
  // Drop empty months from before the user started tracking.
  const first = out.findIndex((b) => b.income > 0 || b.expenses > 0);
  return first > 0 ? out.slice(first) : out;
}

export type CumulativePoint = { day: number; current: number | null; previous: number | null };

export function cumulativeSeries(facts: MonthFacts): CumulativePoint[] {
  const cur = dailyCumulative(facts.history, facts.month, facts.elapsedDays);
  const prev = dailyCumulative(facts.history, facts.previousMonth);
  const days = Math.max(facts.daysInMonth, prev.length);
  return Array.from({ length: days }, (_, i) => ({
    day: i + 1,
    current: i < cur.length ? cur[i] : null,
    previous: i < prev.length ? prev[i] : null,
  }));
}

// ---------------------------------------------------------------- facts for the AI

const major = (minor: number) => Math.round(minor) / 100;
const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

/**
 * The compact, major-unit summary the AI writes from. Every number the coach may
 * mention is in here; the grounding check verifies the output against this object.
 */
export function factsForAI(f: MonthFacts, userName: string) {
  return {
    user_first_name: userName.split(" ")[0],
    currency: f.currency,
    month: f.monthLabel,
    today: f.today,
    month_in_progress: f.inProgress,
    days_elapsed: f.elapsedDays,
    days_in_month: f.daysInMonth,
    comparison_basis: f.comparisonBasis,
    totals: {
      income: major(f.totals.income),
      expenses: major(f.totals.expenses),
      net_saved: major(f.totals.net),
      savings_rate_pct: f.totals.savingsRate,
    },
    previous_period_totals: {
      income: major(f.previousTotals.income),
      expenses: major(f.previousTotals.expenses),
      net_saved: major(f.previousTotals.net),
      savings_rate_pct: f.previousTotals.savingsRate,
    },
    expense_change_pct: f.expenseChange,
    income_change_pct: f.incomeChange,
    categories: f.categories.slice(0, 8).map((c) => ({
      category: c.name,
      spent: major(c.amount),
      share_of_spending_pct: c.share,
      transactions: c.count,
      previous_period: major(c.previous),
      change_pct: c.change,
      difference: major(c.diff),
    })),
    top_merchants: f.merchants.map((m) => ({ merchant: m.merchant, spent: major(m.amount), visits: m.count })),
    weekday_vs_weekend: {
      weekday_avg_per_day: major(f.weekday.weekdayAvgPerDay),
      weekend_avg_per_day: major(f.weekday.weekendAvgPerDay),
      busiest_day: f.weekday.busiestDay?.day ?? null,
      busiest_day_total: f.weekday.busiestDay ? major(f.weekday.busiestDay.amount) : null,
    },
    food_delivery: f.delivery && {
      orders: f.delivery.count,
      weekday_orders: f.delivery.weekdayCount,
      spent: major(f.delivery.total),
      average_order: major(f.delivery.avgOrder),
      previous_period_orders: f.delivery.previousCount,
      previous_period_spent: major(f.delivery.previousTotal),
      change_pct: f.delivery.change,
    },
    budgets: f.budgets.map((b) => ({
      category: b.categoryName,
      limit: major(b.limit),
      spent: major(b.spent),
      used_pct: b.pct,
      remaining: major(b.remaining),
      projected_month_end: major(b.projected),
      status: b.state,
    })),
    goals: f.goals
      .filter((g) => !g.completed)
      .map((g) => ({
        goal: g.name,
        target: major(g.targetAmount),
        saved: major(g.savedAmount),
        remaining: major(g.remaining),
        progress_pct: g.pct,
        deadline: iso(g.deadline),
        avg_saved_per_month: major(g.monthlyRate),
        projected_completion: iso(g.projectedDate),
        needed_per_month_for_deadline: g.requiredMonthly === null ? null : major(g.requiredMonthly),
        on_track: g.onTrack,
      })),
    unusual_expenses: f.anomalies.slice(0, 3).map((a) => ({
      date: iso(a.date),
      category: a.categoryName,
      merchant: a.merchant,
      amount: major(a.amount),
      typical_amount: major(a.typical),
      times_usual: a.ratio,
    })),
    possible_forgotten_subscriptions: f.subscriptions.filter(isOptionalSubscription).map((s) => ({
      merchant: s.merchant,
      monthly_amount: major(s.amount),
      months_in_a_row: s.occurrences,
    })),
    challenges: f.challenges.map((c) => ({
      title: c.title,
      detail: c.description,
      estimated_savings: major(c.savings),
      savings_period: c.period === "month" ? "per month" : "one time",
      assumption: c.assumption ?? null,
      goal_impact: c.goalImpact ? { goal: c.goalImpact.goalName, weeks_sooner: c.goalImpact.weeksSooner } : null,
    })),
    transaction_count: f.transactionCount,
  };
}

export type AIFacts = ReturnType<typeof factsForAI>;
