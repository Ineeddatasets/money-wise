import "server-only";
import { db } from "./db";
import { merchantKey, parseQuickEntry, type QuickEntry } from "./categorize";
import { FALLBACK_CATEGORY, isTxType, type TxType } from "./categories";
import { aiEnabled } from "./ai/client";
import { categorizeWithAI } from "./ai/categorize";

export type CategorySource = "history" | "rules" | "ai" | "default";

export type Categorized = {
  entry: QuickEntry;
  categoryId: string;
  categoryName: string;
  type: TxType;
  source: CategorySource;
};

/**
 * Smart categorization, cheapest signal first:
 * 1. how this user categorized the same merchant before,
 * 2. keyword rules ("jollibee" -> Food),
 * 3. the AI, for text the rules don't know,
 * 4. "Other".
 */
export async function categorizeEntry(userId: string, text: string): Promise<Categorized | null> {
  const entry = parseQuickEntry(text);
  const categories = await db.category.findMany({
    where: { userId, archived: false },
    select: { id: true, name: true, type: true },
  });
  const byName = (name: string, type?: TxType) =>
    categories.find((c) => c.name.toLowerCase() === name.toLowerCase() && (!type || c.type === type));

  const key = merchantKey(entry.merchant);
  if (key) {
    const recent = await db.transaction.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: { merchant: true, categoryId: true, type: true, category: { select: { name: true, archived: true } } },
    });
    const prior = recent.find((t) => merchantKey(t.merchant) === key && !t.category.archived);
    if (prior && isTxType(prior.type)) {
      return { entry, categoryId: prior.categoryId, categoryName: prior.category.name, type: prior.type, source: "history" };
    }
  }

  if (entry.rule) {
    const cat = byName(entry.rule.category, entry.rule.type);
    if (cat) return { entry, categoryId: cat.id, categoryName: cat.name, type: entry.rule.type, source: "rules" };
  }

  if (aiEnabled() && entry.description) {
    const guess = await categorizeWithAI(
      entry.description,
      categories.filter((c) => isTxType(c.type)).map((c) => ({ name: c.name, type: c.type as TxType })),
    );
    const cat = guess && byName(guess.category, guess.type);
    if (cat && guess) return { entry, categoryId: cat.id, categoryName: cat.name, type: guess.type, source: "ai" };
  }

  const fallback = byName(FALLBACK_CATEGORY.expense, "expense") ?? categories.find((c) => c.type === "expense");
  if (!fallback) return null;
  return { entry, categoryId: fallback.id, categoryName: fallback.name, type: "expense", source: "default" };
}
