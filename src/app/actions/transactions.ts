"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, type CurrentUser } from "@/lib/auth";
import { detectAnomalies } from "@/lib/analytics";
import { categorizeEntry } from "@/lib/smart-categorize";
import { parseQuickEntry } from "@/lib/categorize";
import { isTxType } from "@/lib/categories";
import { addDays, isISODate, parseISODate, todayISO } from "@/lib/dates";
import { loadTransactions } from "@/lib/facts";
import { formatMoney, parseAmount } from "@/lib/money";
import { str, type ActionState } from "@/lib/forms";

function refresh() {
  for (const p of ["/dashboard", "/transactions", "/budgets", "/insights"]) revalidatePath(p);
}

/** "This ₱4,500 Shopping expense is 3x your usual. Was this planned?" or undefined. */
async function anomalyNotice(user: CurrentUser, txId: string, date: Date): Promise<string | undefined> {
  const history = await loadTransactions(user.id, addDays(date, -120), addDays(date, 1));
  const tx = history.find((t) => t.id === txId);
  if (!tx) return undefined;
  const [hit] = detectAnomalies([tx], history);
  if (!hit) return undefined;
  const usual = formatMoney(Math.round(hit.typical / 100) * 100, user.currency);
  return `This ${formatMoney(hit.amount, user.currency)} ${hit.categoryName} expense is ${hit.ratio}x your usual (about ${usual}). Was this planned?`;
}

const SOURCE_LABEL = { history: "from your past entries", rules: "auto-tagged", ai: "tagged by AI", default: "uncategorized" } as const;

export async function quickAdd(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const text = str(fd, "text", 200);
  if (!text) return { error: "Type something like “Jollibee 189”." };
  const { amount } = parseQuickEntry(text);
  if (!amount) return { error: "Add an amount, like “Jollibee 189”." };
  if (amount > 100_000_000_00) return { error: "That amount looks too large." };

  const result = await categorizeEntry(user.id, text);
  if (!result) return { error: "No categories found. Add one in Settings." };

  const date = parseISODate(todayISO(user.timezone));
  const tx = await db.transaction.create({
    data: {
      userId: user.id,
      categoryId: result.categoryId,
      type: result.type,
      amount,
      date,
      note: result.entry.description,
      merchant: result.entry.merchant,
    },
  });

  refresh();
  const sign = result.type === "income" ? "+" : "";
  return {
    ok: true,
    message: `Added ${sign}${formatMoney(amount, user.currency)} to ${result.categoryName} (${SOURCE_LABEL[result.source]}).`,
    notice: result.type === "expense" ? await anomalyNotice(user, tx.id, date) : undefined,
  };
}

export async function saveTransaction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const id = str(fd, "id", 40);
  const type = str(fd, "type", 10);
  const amount = parseAmount(str(fd, "amount", 30));
  const categoryId = str(fd, "categoryId", 40);
  const date = str(fd, "date", 10);
  const note = str(fd, "note", 200);

  if (!isTxType(type)) return { error: "Choose income or expense." };
  if (!amount) return { error: "Enter an amount greater than zero." };
  if (amount > 100_000_000_00) return { error: "That amount looks too large." };
  if (!isISODate(date)) return { error: "Pick a valid date." };
  const category = await db.category.findFirst({ where: { id: categoryId, userId: user.id } });
  if (!category) return { error: "Pick a category." };
  if (category.type !== type) return { error: `“${category.name}” is an ${category.type} category.` };

  const data = {
    type,
    amount,
    categoryId,
    date: parseISODate(date),
    note,
    merchant: note ? parseQuickEntry(note).merchant : "",
  };

  if (id) {
    const updated = await db.transaction.updateMany({ where: { id, userId: user.id }, data });
    if (updated.count === 0) return { error: "Transaction not found." };
    refresh();
    redirect("/transactions?saved=1");
  }

  const tx = await db.transaction.create({ data: { ...data, userId: user.id } });
  refresh();
  return {
    ok: true,
    message: `Saved ${formatMoney(amount, user.currency)} in ${category.name}.`,
    notice: type === "expense" ? await anomalyNotice(user, tx.id, data.date) : undefined,
  };
}

export async function deleteTransaction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = str(fd, "id", 40);
  await db.transaction.deleteMany({ where: { id, userId: user.id } });
  refresh();
}
