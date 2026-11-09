export type TxType = "income" | "expense";

export function isTxType(value: unknown): value is TxType {
  return value === "income" || value === "expense";
}

/** Categories every new account starts with. Users can add their own in Settings. */
export const DEFAULT_CATEGORIES: { name: string; icon: string; type: TxType }[] = [
  { name: "Food", icon: "🍔", type: "expense" },
  { name: "Groceries", icon: "🛒", type: "expense" },
  { name: "Transport", icon: "🚌", type: "expense" },
  { name: "Housing", icon: "🏠", type: "expense" },
  { name: "Bills & Utilities", icon: "💡", type: "expense" },
  { name: "Subscriptions", icon: "📺", type: "expense" },
  { name: "Shopping", icon: "🛍️", type: "expense" },
  { name: "Entertainment", icon: "🎬", type: "expense" },
  { name: "Health", icon: "💊", type: "expense" },
  { name: "Education", icon: "📚", type: "expense" },
  { name: "Personal Care", icon: "💇", type: "expense" },
  { name: "Gifts & Donations", icon: "🎁", type: "expense" },
  { name: "Other", icon: "🏷️", type: "expense" },
  { name: "Allowance", icon: "💵", type: "income" },
  { name: "Salary", icon: "💼", type: "income" },
  { name: "Freelance", icon: "💻", type: "income" },
  { name: "Gifts Received", icon: "🎉", type: "income" },
  { name: "Other Income", icon: "💰", type: "income" },
];

export const FALLBACK_CATEGORY: Record<TxType, string> = {
  expense: "Other",
  income: "Other Income",
};
