// The facts engine. Every number the coach talks about is computed here, in plain
// deterministic code; the AI only turns these facts into words.
// Everything in this file is pure (no database), so it is easy to unit test.

import type { TxType } from "./categories";
import { DELIVERY_MERCHANTS, merchantKey } from "./categorize";
import { DAY_MS, WEEKDAYS, addDays, daysInMonth, isWeekend, monthKey, monthRange } from "./dates";
import { pctChange } from "./money";

export type Tx = {
  id: string;
  type: TxType;
  amount: number; // minor units, positive
  date: Date;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  merchant: string;
  note: string;
  recurringId: string | null;
};

const AVG_DAYS_PER_MONTH = 30.44;
const WEEKS_PER_MONTH = 52 / 12;

export function inRange(txs: Tx[], start: Date, end: Date): Tx[] {
  return txs.filter((t) => t.date >= start && t.date < end);
}

export function inMonth(txs: Tx[], month: string): Tx[] {
  const { start, end } = monthRange(month);
  return inRange(txs, start, end);
}

export function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/** Rounds minor units to a friendly step (default: whole 50s of the major unit). */
export function roundFriendly(minor: number, stepMajor = 50): number {
  const step = stepMajor * 100;
  return Math.round(minor / step) * step;
}

// ---------------------------------------------------------------- totals

export type Totals = { income: number; expenses: number; net: number; savingsRate: number | null };

export function totals(txs: Tx[]): Totals {
  let income = 0;
  let expenses = 0;
  for (const t of txs) {
    if (t.type === "income") income += t.amount;
    else expenses += t.amount;
  }
  const net = income - expenses;
  return { income, expenses, net, savingsRate: income > 0 ? Math.round((net / income) * 100) : null };
}

// ---------------------------------------------------------------- categories

export type CategorySpend = {
  categoryId: string;
  name: string;
  icon: string;
  amount: number;
  count: number;
  share: number; // % of total expenses
};

export function spendingByCategory(txs: Tx[]): CategorySpend[] {
  const map = new Map<string, CategorySpend>();
  let total = 0;
  for (const t of txs) {
    if (t.type !== "expense") continue;
    total += t.amount;
    const row = map.get(t.categoryId) ?? {
      categoryId: t.categoryId,
      name: t.categoryName,
      icon: t.categoryIcon,
      amount: 0,
      count: 0,
      share: 0,
    };
    row.amount += t.amount;
    row.count += 1;
    map.set(t.categoryId, row);
  }
  const rows = [...map.values()];
  for (const r of rows) r.share = total > 0 ? Math.round((r.amount / total) * 100) : 0;
  return rows.sort((a, b) => b.amount - a.amount);
}

export type CategoryChange = CategorySpend & { previous: number; diff: number; change: number | null };

/** This period's spending per category next to the previous period's. */
export function compareCategories(current: Tx[], previous: Tx[]): CategoryChange[] {
  const now = spendingByCategory(current);
  const before = new Map(spendingByCategory(previous).map((c) => [c.categoryId, c]));
  const rows: CategoryChange[] = now.map((c) => {
    const prev = before.get(c.categoryId)?.amount ?? 0;
    return { ...c, previous: prev, diff: c.amount - prev, change: pctChange(c.amount, prev) };
  });
  for (const [id, c] of before) {
    if (!rows.some((r) => r.categoryId === id)) {
      rows.push({ ...c, amount: 0, count: 0, share: 0, previous: c.amount, diff: -c.amount, change: -100 });
    }
  }
  return rows;
}

// ---------------------------------------------------------------- merchants & habits

export type MerchantSpend = { merchant: string; amount: number; count: number };

export function topMerchants(txs: Tx[], limit = 5): MerchantSpend[] {
  const map = new Map<string, MerchantSpend>();
  for (const t of txs) {
    if (t.type !== "expense" || !t.merchant) continue;
    const key = merchantKey(t.merchant);
    const row = map.get(key) ?? { merchant: t.merchant, amount: 0, count: 0 };
    row.amount += t.amount;
    row.count += 1;
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount).slice(0, limit);
}

export type WeekdayPattern = {
  weekdayTotal: number;
  weekendTotal: number;
  weekdayAvgPerDay: number;
  weekendAvgPerDay: number;
  busiestDay: { day: string; amount: number } | null;
};

/** Weekday vs weekend spending over the first `elapsedDays` days of the month. */
export function weekdayPattern(txs: Tx[], month: string, elapsedDays: number): WeekdayPattern {
  const { start } = monthRange(month);
  let weekdayDays = 0;
  let weekendDays = 0;
  for (let i = 0; i < elapsedDays; i++) {
    if (isWeekend(addDays(start, i))) weekendDays++;
    else weekdayDays++;
  }
  let weekdayTotal = 0;
  let weekendTotal = 0;
  const byDay = new Array(7).fill(0);
  for (const t of txs) {
    if (t.type !== "expense") continue;
    if (isWeekend(t.date)) weekendTotal += t.amount;
    else weekdayTotal += t.amount;
    byDay[t.date.getUTCDay()] += t.amount;
  }
  const max = Math.max(...byDay);
  return {
    weekdayTotal,
    weekendTotal,
    weekdayAvgPerDay: weekdayDays ? Math.round(weekdayTotal / weekdayDays) : 0,
    weekendAvgPerDay: weekendDays ? Math.round(weekendTotal / weekendDays) : 0,
    busiestDay: max > 0 ? { day: WEEKDAYS[byDay.indexOf(max)], amount: max } : null,
  };
}

export type DeliveryHabit = {
  categoryIds: string[];
  count: number;
  total: number;
  avgOrder: number;
  weekdayCount: number;
  previousCount: number;
  previousTotal: number;
  change: number | null; // % change in delivery spending vs previous period
};

const DELIVERY_KEYS = new Set(DELIVERY_MERCHANTS.map(merchantKey));

function isDelivery(t: Tx): boolean {
  return t.type === "expense" && DELIVERY_KEYS.has(merchantKey(t.merchant));
}

export function deliveryHabit(current: Tx[], previous: Tx[]): DeliveryHabit | null {
  const now = current.filter(isDelivery);
  const before = previous.filter(isDelivery);
  if (now.length === 0 && before.length === 0) return null;
  const total = now.reduce((s, t) => s + t.amount, 0);
  const previousTotal = before.reduce((s, t) => s + t.amount, 0);
  return {
    categoryIds: [...new Set(now.map((t) => t.categoryId))],
    count: now.length,
    total,
    avgOrder: now.length ? Math.round(total / now.length) : 0,
    weekdayCount: now.filter((t) => !isWeekend(t.date)).length,
    previousCount: before.length,
    previousTotal,
    change: pctChange(total, previousTotal),
  };
}

/** Running total of expenses for each day of the month (index 0 = day 1), up to `upToDay`. */
export function dailyCumulative(txs: Tx[], month: string, upToDay = daysInMonth(month)): number[] {
  const perDay = new Array(daysInMonth(month)).fill(0);
  for (const t of txs) {
    if (t.type === "expense" && monthKey(t.date) === month) perDay[t.date.getUTCDate() - 1] += t.amount;
  }
  const out: number[] = [];
  let running = 0;
  for (let i = 0; i < upToDay; i++) {
    running += perDay[i];
    out.push(running);
  }
  return out;
}

// ---------------------------------------------------------------- budgets

export type BudgetInput = { categoryId: string; categoryName: string; icon: string; limit: number };

export type BudgetState = "ok" | "pace" | "warning" | "over";

export type BudgetStatus = BudgetInput & {
  spent: number;
  remaining: number;
  pct: number;
  projected: number; // end-of-month spend at the current pace
  state: BudgetState;
};

/** How far through the month we are: 1 for past months, 0 for future ones. */
export function monthProgress(month: string, todayISO: string): { elapsedDays: number; fraction: number } {
  const total = daysInMonth(month);
  const currentMonth = todayISO.slice(0, 7);
  if (month < currentMonth) return { elapsedDays: total, fraction: 1 };
  if (month > currentMonth) return { elapsedDays: 0, fraction: 0 };
  const day = Number(todayISO.slice(8, 10));
  return { elapsedDays: day, fraction: day / total };
}

export function budgetStatuses(budgets: BudgetInput[], monthTxs: Tx[], month: string, todayISO: string): BudgetStatus[] {
  const { fraction } = monthProgress(month, todayISO);
  const spentBy = new Map<string, number>();
  for (const t of monthTxs) {
    if (t.type === "expense") spentBy.set(t.categoryId, (spentBy.get(t.categoryId) ?? 0) + t.amount);
  }
  return budgets
    .map((b) => {
      const spent = spentBy.get(b.categoryId) ?? 0;
      const pct = b.limit > 0 ? Math.round((spent / b.limit) * 100) : 0;
      const projected = fraction > 0 ? Math.round(spent / fraction) : spent;
      let state: BudgetState = "ok";
      if (spent > b.limit) state = "over";
      else if (pct >= 85) state = "warning";
      else if (fraction < 1 && pct >= 50 && projected > b.limit * 1.05) state = "pace";
      return { ...b, spent, remaining: b.limit - spent, pct, projected, state };
    })
    .sort((a, b) => b.pct - a.pct);
}

// ---------------------------------------------------------------- goals

export type GoalInput = {
  id: string;
  name: string;
  icon: string;
  targetAmount: number;
  savedAmount: number;
  deadline: Date | null;
  createdAt: Date;
  contributions: { amount: number; date: Date }[];
};

export type GoalProjection = GoalInput & {
  remaining: number;
  pct: number;
  monthlyRate: number; // average saved per month recently
  projectedDate: Date | null;
  monthsToGo: number | null;
  requiredMonthly: number | null; // needed per month to hit the deadline
  onTrack: boolean | null;
  completed: boolean;
};

export function projectGoal(goal: GoalInput, today: Date): GoalProjection {
  const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
  const pct = goal.targetAmount > 0 ? Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100)) : 0;
  const completed = remaining === 0;

  // Average monthly saving over the last 90 days (or since the goal was created).
  const windowStart = new Date(Math.max(today.getTime() - 90 * DAY_MS, goal.createdAt.getTime()));
  const months = Math.max(1, (today.getTime() - windowStart.getTime()) / DAY_MS / AVG_DAYS_PER_MONTH);
  const recent = goal.contributions
    .filter((c) => c.date >= windowStart && c.date <= today)
    .reduce((s, c) => s + c.amount, 0);
  const monthlyRate = Math.max(0, Math.round(recent / months / 100) * 100); // whole currency units

  let projectedDate: Date | null = null;
  let monthsToGo: number | null = null;
  if (completed) {
    monthsToGo = 0;
  } else if (monthlyRate > 0) {
    monthsToGo = Math.round((remaining / monthlyRate) * 10) / 10;
    projectedDate = addDays(today, Math.ceil(monthsToGo * AVG_DAYS_PER_MONTH));
  }

  let requiredMonthly: number | null = null;
  let onTrack: boolean | null = null;
  if (goal.deadline && !completed) {
    const monthsLeft = (goal.deadline.getTime() - today.getTime()) / DAY_MS / AVG_DAYS_PER_MONTH;
    requiredMonthly = monthsLeft > 0 ? Math.ceil(remaining / Math.max(monthsLeft, 0.5) / 100) * 100 : remaining;
    onTrack = projectedDate ? projectedDate <= goal.deadline : false;
  }

  return { ...goal, remaining, pct, monthlyRate, projectedDate, monthsToGo, requiredMonthly, onTrack, completed };
}

/** How many weeks sooner a goal is reached by saving `extraPerMonth` more each month. */
export function weeksSooner(remaining: number, monthlyRate: number, extraPerMonth: number): number | null {
  if (remaining <= 0 || monthlyRate <= 0 || extraPerMonth <= 0) return null;
  const before = remaining / monthlyRate;
  const after = remaining / (monthlyRate + extraPerMonth);
  return Math.round(((before - after) * AVG_DAYS_PER_MONTH) / 7);
}

// ---------------------------------------------------------------- anomalies

export type Anomaly = {
  txId: string;
  date: Date;
  categoryId: string;
  categoryName: string;
  merchant: string;
  amount: number;
  typical: number; // median of recent same-category expenses
  ratio: number;
};

/**
 * Flags expenses that are at least `ratio` times the median of the same category's
 * expenses over the previous 120 days AND bigger than any of them, so an occasional
 * Grab ride among daily jeep fares isn't "unusual". Needs `minSamples` of history.
 */
export function detectAnomalies(
  candidates: Tx[],
  history: Tx[],
  { minSamples = 4, ratio = 3 }: { minSamples?: number; ratio?: number } = {},
): Anomaly[] {
  const out: Anomaly[] = [];
  for (const t of candidates) {
    if (t.type !== "expense" || t.recurringId) continue;
    const windowStart = t.date.getTime() - 120 * DAY_MS;
    const samples = history
      .filter(
        (h) =>
          h.id !== t.id &&
          h.type === "expense" &&
          h.categoryId === t.categoryId &&
          h.date.getTime() <= t.date.getTime() &&
          h.date.getTime() >= windowStart,
      )
      .map((h) => h.amount);
    if (samples.length < minSamples) continue;
    const typical = median(samples);
    if (typical > 0 && t.amount >= typical * ratio && t.amount > Math.max(...samples)) {
      out.push({
        txId: t.id,
        date: t.date,
        categoryId: t.categoryId,
        categoryName: t.categoryName,
        merchant: t.merchant,
        amount: t.amount,
        typical,
        ratio: Math.round((t.amount / typical) * 10) / 10,
      });
    }
  }
  return out.sort((a, b) => b.date.getTime() - a.date.getTime());
}

// ---------------------------------------------------------------- subscriptions

export type DetectedSubscription = {
  merchant: string;
  categoryId: string;
  categoryName: string;
  amount: number;
  occurrences: number;
  lastDate: Date;
  nextExpected: Date;
};

/**
 * Finds charges that repeat about once a month at about the same amount but are not
 * tracked as recurring: the "subscriptions you may have forgotten about".
 */
export function detectSubscriptions(txs: Tx[], today: Date): DetectedSubscription[] {
  const since = today.getTime() - 125 * DAY_MS;
  const groups = new Map<string, Tx[]>();
  for (const t of txs) {
    if (t.type !== "expense" || t.recurringId || !t.merchant) continue;
    if (t.date.getTime() < since || t.date > today) continue;
    const key = merchantKey(t.merchant);
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }

  const out: DetectedSubscription[] = [];
  for (const items of groups.values()) {
    const sorted = [...items].sort((a, b) => a.date.getTime() - b.date.getTime());
    const isSubCategory = sorted[0].categoryName === "Subscriptions";
    if (sorted.length < (isSubCategory ? 2 : 3)) continue;

    const months = new Set(sorted.map((t) => monthKey(t.date)));
    if (months.size !== sorted.length) continue; // more than one charge in a month: a habit, not a subscription

    const typical = median(sorted.map((t) => t.amount));
    if (!sorted.every((t) => Math.abs(t.amount - typical) <= typical * 0.1)) continue;

    const gapsOk = sorted.slice(1).every((t, i) => {
      const gap = (t.date.getTime() - sorted[i].date.getTime()) / DAY_MS;
      return gap >= 25 && gap <= 35;
    });
    if (!gapsOk) continue;

    const last = sorted[sorted.length - 1];
    if ((today.getTime() - last.date.getTime()) / DAY_MS > 40) continue; // looks cancelled already

    out.push({
      merchant: last.merchant,
      categoryId: last.categoryId,
      categoryName: last.categoryName,
      amount: last.amount,
      occurrences: sorted.length,
      lastDate: last.date,
      nextExpected: addDays(last.date, 30),
    });
  }
  return out.sort((a, b) => b.amount - a.amount);
}

const ESSENTIAL_CATEGORIES = new Set(["Housing", "Bills & Utilities", "Groceries", "Health", "Education", "Transport"]);

/** A repeating charge you could cancel (a streaming service), as opposed to a bill you must pay. */
export function isOptionalSubscription(s: { categoryName: string }): boolean {
  return !ESSENTIAL_CATEGORIES.has(s.categoryName);
}

// ---------------------------------------------------------------- challenges

export type Challenge = {
  id: string;
  title: string;
  description: string;
  savings: number; // minor units
  period: "month" | "once";
  assumption?: string;
  goalImpact?: { goalName: string; weeksSooner: number };
};

/** Share of a delivery order we assume a home-cooked meal costs. Stated to the user as an assumption. */
export const HOME_COOKED_RATIO = 0.4;

export function buildChallenges(input: {
  delivery: DeliveryHabit | null;
  categories: CategoryChange[];
  merchants: MerchantSpend[];
  weekday: WeekdayPattern;
  subscriptions: DetectedSubscription[];
  anomalies?: Anomaly[];
  monthExpenses: number;
  goal: GoalProjection | null;
}): Challenge[] {
  const list: Challenge[] = [];
  const { delivery, goal } = input;

  // One-off purchases shouldn't turn into "save this every month" advice.
  const oneOffs = new Map<string, number>();
  for (const a of input.anomalies ?? []) oneOffs.set(a.categoryId, (oneOffs.get(a.categoryId) ?? 0) + a.amount);
  const categories = input.categories.map((c) => {
    const amount = c.amount - (oneOffs.get(c.categoryId) ?? 0);
    return { ...c, amount, diff: amount - c.previous, change: c.previous > 0 ? Math.round(((amount - c.previous) / c.previous) * 100) : null };
  });

  if (delivery && delivery.count >= 4) {
    const savings = roundFriendly(2 * WEEKS_PER_MONTH * delivery.avgOrder * (1 - HOME_COOKED_RATIO));
    list.push({
      id: "cook-two",
      title: "Cook 2 of your delivery meals each week",
      description: `You ordered delivery ${delivery.count} times this month. Swapping 2 orders a week for home-cooked meals frees up money every month.`,
      savings,
      period: "month",
      assumption: `Assumes a home-cooked meal costs about ${Math.round(HOME_COOKED_RATIO * 100)}% of your average delivery order.`,
    });
  }

  const grower = categories
    .filter((c) => c.change !== null && c.change >= 20 && c.diff >= input.monthExpenses * 0.05)
    .sort((a, b) => b.diff - a.diff)[0];
  // If delivery is what's growing, the delivery challenge already covers it.
  const coveredByDelivery = list.some((c) => c.id === "cook-two") && delivery?.categoryIds.includes(grower?.categoryId ?? "");
  if (grower && !coveredByDelivery) {
    list.push({
      id: `trim-${grower.categoryId}`,
      title: `Bring ${grower.name} back to last month's level`,
      description: `${grower.name} is up ${grower.change}% on last month.`,
      savings: grower.diff,
      period: "month",
    });
  }

  const frequent = input.merchants
    .filter((m) => m.count >= 6 && !DELIVERY_KEYS.has(merchantKey(m.merchant)))
    .sort((a, b) => b.count - a.count)[0];
  if (frequent) {
    list.push({
      id: `halve-${merchantKey(frequent.merchant)}`,
      title: `Halve your ${frequent.merchant} runs`,
      description: `${frequent.count} visits this month. Going half as often keeps the treat and saves the rest.`,
      savings: roundFriendly(frequent.amount / 2, 10),
      period: "month",
    });
  }

  for (const s of input.subscriptions.filter(isOptionalSubscription).slice(0, 2)) {
    list.push({
      id: `sub-${merchantKey(s.merchant)}`,
      title: `Cancel ${s.merchant} if you don't use it`,
      description: `It has charged you ${s.occurrences} months in a row without being tracked as a subscription.`,
      savings: s.amount,
      period: "month",
    });
  }

  const w = input.weekday;
  if (w.weekendAvgPerDay > 0 && w.weekendAvgPerDay > w.weekdayAvgPerDay * 1.3) {
    list.push({
      id: "no-spend-weekend",
      title: "Try one no-spend weekend",
      description: "Your weekend days cost noticeably more than weekdays.",
      savings: roundFriendly(w.weekendAvgPerDay * 2, 10),
      period: "once",
    });
  }

  if (goal && !goal.completed) {
    for (const c of list) {
      if (c.period !== "month") continue;
      const weeks = weeksSooner(goal.remaining, goal.monthlyRate, c.savings);
      if (weeks && weeks >= 1) c.goalImpact = { goalName: goal.name, weeksSooner: weeks };
    }
  }

  return list.filter((c) => c.savings > 0).sort((a, b) => b.savings - a.savings).slice(0, 4);
}
