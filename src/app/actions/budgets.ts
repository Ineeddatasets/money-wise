"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addMonths, isMonthKey } from "@/lib/dates";
import { parseAmount } from "@/lib/money";
import { str, type ActionState } from "@/lib/forms";

function refresh() {
  for (const p of ["/budgets", "/dashboard", "/insights"]) revalidatePath(p);
}

export async function setBudget(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const categoryId = str(fd, "categoryId", 40);
  const month = str(fd, "month", 7);
  const raw = str(fd, "amount", 30);
  if (!isMonthKey(month)) return { error: "Invalid month." };

  const category = await db.category.findFirst({ where: { id: categoryId, userId: user.id, type: "expense" } });
  if (!category) return { error: "Category not found." };

  if (!raw || raw === "0") {
    await db.budget.deleteMany({ where: { userId: user.id, categoryId, month } });
    refresh();
    return { ok: true, message: `Removed the ${category.name} budget.` };
  }

  const limitAmount = parseAmount(raw);
  if (!limitAmount) return { error: "Enter a budget amount." };
  await db.budget.upsert({
    where: { userId_categoryId_month: { userId: user.id, categoryId, month } },
    create: { userId: user.id, categoryId, month, limitAmount },
    update: { limitAmount },
  });
  refresh();
  return { ok: true, message: `Saved.` };
}

/** Copies budgets from the most recent earlier month that has any. */
export async function copyBudgets(fd: FormData): Promise<void> {
  const user = await requireUser();
  const month = str(fd, "month", 7);
  if (!isMonthKey(month)) return;
  for (let i = 1; i <= 12; i++) {
    const source = await db.budget.findMany({ where: { userId: user.id, month: addMonths(month, -i) } });
    if (source.length === 0) continue;
    await db.$transaction(
      source.map((b) =>
        db.budget.upsert({
          where: { userId_categoryId_month: { userId: user.id, categoryId: b.categoryId, month } },
          create: { userId: user.id, categoryId: b.categoryId, month, limitAmount: b.limitAmount },
          update: {},
        }),
      ),
    );
    break;
  }
  refresh();
}
