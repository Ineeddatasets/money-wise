// Data lookups shared by the AI coach's tools and the free rule-based coach,
// so both modes answer from exactly the same numbers.
import "server-only";
import { db } from "./db";
import type { CurrentUser } from "./auth";
import { assessAffordability, type Affordability } from "./affordability";
import { addDays, monthRange, parseISODate, todayISO } from "./dates";
import { loadGoalProjections, loadTransactions } from "./facts";

/** Inclusive YYYY-MM-DD dates to a [start, end) range, capped at about 400 days. */
export function inclusiveRange(start: string, end: string): { start: Date; end: Date } {
  let s = parseISODate(start);
  let e = addDays(parseISODate(end), 1);
  if (e < s) [s, e] = [addDays(e, -1), addDays(s, 1)];
  if (e.getTime() - s.getTime() > 400 * 86_400_000) s = addDays(e, -400);
  return { start: s, end: e };
}

/** Ids of the user's categories whose name matches `name` (loosely), or null when no name is given. */
export async function findCategoryIds(userId: string, name: string | undefined): Promise<string[] | null> {
  if (!name) return null;
  const cats = await db.category.findMany({ where: { userId }, select: { id: true, name: true } });
  const lower = name.toLowerCase();
  return cats.filter((c) => c.name.toLowerCase().includes(lower) || lower.includes(c.name.toLowerCase())).map((c) => c.id);
}

/** Would a purchase of `amount` (minor units) fit this month? */
export async function affordabilityFor(user: CurrentUser, amount: number, category?: string): Promise<Affordability> {
  const today = todayISO(user.timezone);
  const month = today.slice(0, 7);
  const { start, end } = monthRange(month);
  const [txs, rules, goals] = await Promise.all([
    loadTransactions(user.id, start, end),
    db.recurringRule.findMany({ where: { userId: user.id, active: true } }),
    loadGoalProjections(user.id, parseISODate(today)),
  ]);

  let budget: { category: string; limit: number; categoryId: string } | null = null;
  const ids = await findCategoryIds(user.id, category);
  if (ids?.length) {
    const b = await db.budget.findFirst({
      where: { userId: user.id, month, categoryId: { in: ids } },
      include: { category: { select: { name: true } } },
    });
    if (b) budget = { category: b.category.name, limit: b.limitAmount, categoryId: b.categoryId };
  }

  return assessAffordability({
    amount,
    txs,
    rules: rules.map((r) => ({ ...r, type: r.type === "income" ? "income" : "expense" })),
    todayISO: today,
    goalMonthlySavings: goals.filter((g) => !g.completed).reduce((s, g) => s + g.monthlyRate, 0),
    budget,
  });
}
