// "Can I afford it?" in plain arithmetic, so the coach can explain a verdict it did not compute.

import { inMonth, median, type Tx } from "./analytics";
import { addDays, addMonthsToDate, daysInMonth, monthRange, parseISODate } from "./dates";

export type RuleLike = { type: "income" | "expense"; amount: number; frequency: string; nextDate: Date; active: boolean };

/** Sum of a rule's occurrences in [from, to). */
export function occurrencesBetween(rule: RuleLike, from: Date, to: Date): number {
  if (!rule.active) return 0;
  let total = 0;
  let d = rule.nextDate;
  for (let guard = 0; d < to && guard < 400; guard++) {
    if (d >= from) total += rule.amount;
    d = rule.frequency === "weekly" ? addDays(d, 7) : addMonthsToDate(d, 1);
  }
  return total;
}

export type Affordability = {
  amount: number;
  incomeSoFar: number;
  expensesSoFar: number;
  upcomingRecurringIncome: number;
  upcomingRecurringExpenses: number;
  expectedEverydaySpending: number; // everyday spending for the rest of the month at the current daily pace
  daysLeft: number;
  usualGoalSavings: number;
  leftAfterPurchase: number;
  leftAfterPurchaseAndSavings: number;
  budget: { category: string; limit: number; spent: number; remainingAfterPurchase: number } | null;
  verdict: "comfortable" | "tight" | "not_recommended";
};

export function assessAffordability(input: {
  amount: number;
  txs: Tx[]; // this month's transactions
  rules: RuleLike[];
  todayISO: string;
  goalMonthlySavings: number;
  budget?: { category: string; limit: number; categoryId: string } | null;
}): Affordability {
  const month = input.todayISO.slice(0, 7);
  const monthTxs = inMonth(input.txs, month);
  const today = parseISODate(input.todayISO);
  const tomorrow = addDays(today, 1);
  const { end } = monthRange(month);
  const day = today.getUTCDate();
  const daysLeft = daysInMonth(month) - day;

  let incomeSoFar = 0;
  let expensesSoFar = 0;
  const everyday: number[] = [];
  for (const t of monthTxs) {
    if (t.date > today) continue;
    if (t.type === "income") incomeSoFar += t.amount;
    else {
      expensesSoFar += t.amount;
      if (!t.recurringId) everyday.push(t.amount);
    }
  }
  // One-off big purchases (10x a typical expense) shouldn't count as a daily habit.
  const typical = median(everyday);
  const everydaySoFar = everyday.filter((a) => a < typical * 10).reduce((s, a) => s + a, 0);

  const upcomingRecurringIncome = input.rules
    .filter((r) => r.type === "income")
    .reduce((s, r) => s + occurrencesBetween(r, tomorrow, end), 0);
  const upcomingRecurringExpenses = input.rules
    .filter((r) => r.type === "expense")
    .reduce((s, r) => s + occurrencesBetween(r, tomorrow, end), 0);
  // An estimate, so keep it to whole currency units.
  const expectedEverydaySpending = Math.round(((everydaySoFar / Math.max(day, 1)) * daysLeft) / 100) * 100;

  const leftAfterPurchase =
    incomeSoFar + upcomingRecurringIncome - expensesSoFar - upcomingRecurringExpenses - expectedEverydaySpending - input.amount;
  const leftAfterPurchaseAndSavings = leftAfterPurchase - input.goalMonthlySavings;

  let budget: Affordability["budget"] = null;
  if (input.budget) {
    const spent = monthTxs
      .filter((t) => t.type === "expense" && t.categoryId === input.budget!.categoryId)
      .reduce((s, t) => s + t.amount, 0);
    budget = {
      category: input.budget.category,
      limit: input.budget.limit,
      spent,
      remainingAfterPurchase: input.budget.limit - spent - input.amount,
    };
  }

  const cushion = (incomeSoFar + upcomingRecurringIncome) * 0.1;
  let verdict: Affordability["verdict"] = "not_recommended";
  if (leftAfterPurchaseAndSavings >= cushion && (!budget || budget.remainingAfterPurchase >= 0)) verdict = "comfortable";
  else if (leftAfterPurchase >= 0) verdict = "tight";

  return {
    amount: input.amount,
    incomeSoFar,
    expensesSoFar,
    upcomingRecurringIncome,
    upcomingRecurringExpenses,
    expectedEverydaySpending,
    daysLeft,
    usualGoalSavings: input.goalMonthlySavings,
    leftAfterPurchase,
    leftAfterPurchaseAndSavings,
    budget,
    verdict,
  };
}
