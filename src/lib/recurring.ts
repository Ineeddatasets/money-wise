import "server-only";
import { db } from "./db";
import { addDays, addMonthsToDate, parseISODate, todayISO } from "./dates";
import type { CurrentUser } from "./auth";

export function advance(date: Date, frequency: string): Date {
  return frequency === "weekly" ? addDays(date, 7) : addMonthsToDate(date, 1);
}

/**
 * Logs every recurring transaction that has come due (rent, subscriptions, allowance).
 * Runs when the user opens the app, so no background job is needed. The nextDate
 * check-and-set makes it safe when two requests race.
 */
export async function processDueRecurring(user: CurrentUser): Promise<number> {
  const today = parseISODate(todayISO(user.timezone));
  const due = await db.recurringRule.findMany({
    where: { userId: user.id, active: true, nextDate: { lte: today } },
  });

  let created = 0;
  for (const rule of due) {
    const dates: Date[] = [];
    let next = rule.nextDate;
    while (next <= today && dates.length < 120) {
      dates.push(next);
      next = advance(next, rule.frequency);
    }
    await db.$transaction(async (tx) => {
      const claimed = await tx.recurringRule.updateMany({
        where: { id: rule.id, nextDate: rule.nextDate },
        data: { nextDate: next },
      });
      if (claimed.count !== 1) return;
      await tx.transaction.createMany({
        data: dates.map((date) => ({
          userId: user.id,
          categoryId: rule.categoryId,
          type: rule.type,
          amount: rule.amount,
          date,
          note: rule.note,
          merchant: rule.note,
          recurringId: rule.id,
        })),
      });
      created += dates.length;
    });
  }
  return created;
}
