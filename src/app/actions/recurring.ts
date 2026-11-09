"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { isTxType } from "@/lib/categories";
import { merchantKey } from "@/lib/categorize";
import { addDays, addMonthsToDate, isISODate, parseISODate, todayISO } from "@/lib/dates";
import { parseAmount } from "@/lib/money";
import { processDueRecurring } from "@/lib/recurring";
import { str, type ActionState } from "@/lib/forms";

function refresh() {
  for (const p of ["/recurring", "/transactions", "/dashboard", "/insights"]) revalidatePath(p);
}

export async function createRule(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const type = str(fd, "type", 10);
  const amount = parseAmount(str(fd, "amount", 30));
  const categoryId = str(fd, "categoryId", 40);
  const note = str(fd, "note", 80);
  const frequency = str(fd, "frequency", 10);
  const startDate = str(fd, "startDate", 10);

  if (!isTxType(type)) return { error: "Choose income or expense." };
  if (!amount) return { error: "Enter an amount." };
  if (!note) return { error: "Name it, e.g. “Netflix” or “Monthly allowance”." };
  if (frequency !== "weekly" && frequency !== "monthly") return { error: "Choose how often it repeats." };
  if (!isISODate(startDate)) return { error: "Pick the next date it happens." };
  const category = await db.category.findFirst({ where: { id: categoryId, userId: user.id, type } });
  if (!category) return { error: "Pick a matching category." };

  await db.recurringRule.create({
    data: { userId: user.id, type, amount, categoryId, note, frequency, nextDate: parseISODate(startDate) },
  });
  const logged = await processDueRecurring(user);
  refresh();
  return { ok: true, message: logged ? `Saved, and logged ${logged} past occurrence${logged > 1 ? "s" : ""}.` : "Saved." };
}

export async function toggleRule(fd: FormData): Promise<void> {
  const user = await requireUser();
  const rule = await db.recurringRule.findFirst({ where: { id: str(fd, "id", 40), userId: user.id } });
  if (!rule) return;
  let nextDate = rule.nextDate;
  if (!rule.active) {
    // Resuming: skip occurrences missed while paused instead of back-filling them.
    const today = parseISODate(todayISO(user.timezone));
    while (nextDate < today) nextDate = rule.frequency === "weekly" ? addDays(nextDate, 7) : addMonthsToDate(nextDate, 1);
  }
  await db.recurringRule.update({ where: { id: rule.id }, data: { active: !rule.active, nextDate } });
  refresh();
}

export async function deleteRule(fd: FormData): Promise<void> {
  const user = await requireUser();
  await db.recurringRule.deleteMany({ where: { id: str(fd, "id", 40), userId: user.id } });
  refresh();
}

/** Turns a detected subscription into a tracked recurring expense and links its past charges. */
export async function trackSubscription(fd: FormData): Promise<void> {
  const user = await requireUser();
  const merchant = str(fd, "merchant", 80);
  const categoryId = str(fd, "categoryId", 40);
  const amount = Number(str(fd, "amount", 20));
  const lastDate = str(fd, "lastDate", 10);
  if (!merchant || !Number.isInteger(amount) || amount <= 0 || !isISODate(lastDate)) return;
  const category = await db.category.findFirst({ where: { id: categoryId, userId: user.id } });
  if (!category) return;

  const rule = await db.recurringRule.create({
    data: {
      userId: user.id,
      type: "expense",
      amount,
      categoryId,
      note: merchant,
      frequency: "monthly",
      nextDate: addMonthsToDate(parseISODate(lastDate), 1),
    },
  });
  const key = merchantKey(merchant);
  const past = await db.transaction.findMany({
    where: { userId: user.id, type: "expense", recurringId: null },
    select: { id: true, merchant: true },
  });
  const ids = past.filter((t) => merchantKey(t.merchant) === key).map((t) => t.id);
  if (ids.length) await db.transaction.updateMany({ where: { id: { in: ids } }, data: { recurringId: rule.id } });
  await processDueRecurring(user);
  refresh();
}
