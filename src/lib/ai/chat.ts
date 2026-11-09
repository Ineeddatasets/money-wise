import "server-only";
import { z } from "zod";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import type Anthropic from "@anthropic-ai/sdk";
import { AI_MODEL, anthropic, fallbackParams } from "./client";
import { db } from "../db";
import type { CurrentUser } from "../auth";
import { compareCategories, inMonth, spendingByCategory, topMerchants, totals } from "../analytics";
import { addDays, addMonths, isISODate, isMonthKey, monthRange, parseISODate, todayISO, toISODate } from "../dates";
import { loadBudgetStatuses, loadGoalProjections, loadTransactions } from "../facts";
import { affordabilityFor, findCategoryIds as findIds, inclusiveRange as dateRange } from "../coach-data";
import { toMinor } from "../money";

const major = (minor: number) => Math.round(minor) / 100;
const isoDate = z.string().refine(isISODate, "Use YYYY-MM-DD");
const monthStr = z.string().refine(isMonthKey, "Use YYYY-MM");

export type ChatTurn = { role: "user" | "assistant"; content: string };
export type ToolCallSummary = { name: string; input: unknown };

function makeTools(user: CurrentUser) {
  const today = todayISO(user.timezone);
  const findCategoryIds = (name: string | undefined) => findIds(user.id, name);

  const getSpending = betaZodTool({
    name: "get_spending",
    description:
      "Total income and expenses for a date range, broken down by category, plus the top merchants. Use for questions like 'how much did I spend on transport in September' or 'where did my money go last week'.",
    inputSchema: z.object({
      start_date: isoDate.describe("First day, YYYY-MM-DD"),
      end_date: isoDate.describe("Last day (inclusive), YYYY-MM-DD"),
      category: z.string().optional().describe("Optional category name to filter to, e.g. 'Transport'"),
    }),
    run: async ({ start_date, end_date, category }) => {
      const { start, end } = dateRange(start_date, end_date);
      let txs = await loadTransactions(user.id, start, end);
      const ids = await findCategoryIds(category);
      if (ids) txs = txs.filter((t) => ids.includes(t.categoryId));
      const t = totals(txs);
      return JSON.stringify({
        currency: user.currency,
        period: { from: toISODate(start), to: toISODate(addDays(end, -1)) },
        category_filter: category ?? null,
        total_income: major(t.income),
        total_expenses: major(t.expenses),
        net: major(t.net),
        transaction_count: txs.length,
        by_category: spendingByCategory(txs).map((c) => ({
          category: c.name,
          spent: major(c.amount),
          share_pct: c.share,
          transactions: c.count,
        })),
        top_merchants: topMerchants(txs, 5).map((m) => ({ merchant: m.merchant, spent: major(m.amount), visits: m.count })),
      });
    },
  });

  const listTransactions = betaZodTool({
    name: "list_transactions",
    description: "Individual transactions in a date range, newest first. Use when the user asks about specific purchases.",
    inputSchema: z.object({
      start_date: isoDate,
      end_date: isoDate,
      category: z.string().optional(),
      type: z.enum(["income", "expense"]).optional(),
      search: z.string().optional().describe("Text to match in the merchant or note"),
      limit: z.number().int().min(1).max(50).optional(),
    }),
    run: async ({ start_date, end_date, category, type, search, limit }) => {
      const { start, end } = dateRange(start_date, end_date);
      let txs = await loadTransactions(user.id, start, end);
      const ids = await findCategoryIds(category);
      if (ids) txs = txs.filter((t) => ids.includes(t.categoryId));
      if (type) txs = txs.filter((t) => t.type === type);
      if (search) {
        const q = search.toLowerCase();
        txs = txs.filter((t) => t.merchant.toLowerCase().includes(q) || t.note.toLowerCase().includes(q));
      }
      const rows = txs.reverse().slice(0, limit ?? 20);
      return JSON.stringify({
        currency: user.currency,
        matches: txs.length,
        shown: rows.length,
        transactions: rows.map((t) => ({
          date: toISODate(t.date),
          type: t.type,
          category: t.categoryName,
          merchant: t.merchant,
          note: t.note,
          amount: major(t.amount),
        })),
      });
    },
  });

  const getBudgetStatus = betaZodTool({
    name: "get_budget_status",
    description: "Each budget's limit, amount spent, % used and projected month-end spend for a month (default: this month).",
    inputSchema: z.object({ month: monthStr.optional().describe("YYYY-MM") }),
    run: async ({ month }) => {
      const m = month ?? today.slice(0, 7);
      const { start, end } = monthRange(m);
      const txs = await loadTransactions(user.id, start, end);
      const statuses = await loadBudgetStatuses(user.id, m, txs, today);
      return JSON.stringify({
        currency: user.currency,
        month: m,
        budgets: statuses.map((b) => ({
          category: b.categoryName,
          limit: major(b.limit),
          spent: major(b.spent),
          remaining: major(b.remaining),
          used_pct: b.pct,
          projected_month_end: major(b.projected),
          status: b.state,
        })),
      });
    },
  });

  const getGoals = betaZodTool({
    name: "get_goals",
    description: "Savings goals with progress, average monthly saving, projected completion date and whether each is on track.",
    inputSchema: z.object({}),
    run: async () => {
      const goals = await loadGoalProjections(user.id, parseISODate(today));
      return JSON.stringify({
        currency: user.currency,
        goals: goals.map((g) => ({
          goal: g.name,
          target: major(g.targetAmount),
          saved: major(g.savedAmount),
          remaining: major(g.remaining),
          progress_pct: g.pct,
          deadline: g.deadline ? toISODate(g.deadline) : null,
          avg_saved_per_month: major(g.monthlyRate),
          projected_completion: g.projectedDate ? toISODate(g.projectedDate) : null,
          needed_per_month_for_deadline: g.requiredMonthly === null ? null : major(g.requiredMonthly),
          on_track: g.onTrack,
          completed: g.completed,
        })),
      });
    },
  });

  const checkAffordability = betaZodTool({
    name: "check_affordability",
    description:
      "Checks whether a purchase fits this month: income so far, spending so far, upcoming recurring bills and income, expected everyday spending for the rest of the month, usual goal savings, the category budget, and a verdict. Always use this for 'can I afford X' questions.",
    inputSchema: z.object({
      amount: z.number().positive().describe("Purchase amount in the user's currency, e.g. 3000"),
      category: z.string().optional().describe("Category the purchase belongs to, e.g. 'Entertainment'"),
    }),
    run: async ({ amount, category }) => {
      const a = await affordabilityFor(user, toMinor(amount), category);
      return JSON.stringify({
        currency: user.currency,
        purchase: major(a.amount),
        income_so_far: major(a.incomeSoFar),
        spent_so_far: major(a.expensesSoFar),
        upcoming_recurring_income: major(a.upcomingRecurringIncome),
        upcoming_recurring_bills: major(a.upcomingRecurringExpenses),
        expected_everyday_spending_rest_of_month: major(a.expectedEverydaySpending),
        days_left_in_month: a.daysLeft,
        usual_monthly_goal_savings: major(a.usualGoalSavings),
        left_at_month_end_after_purchase: major(a.leftAfterPurchase),
        left_after_purchase_and_usual_savings: major(a.leftAfterPurchaseAndSavings),
        budget: a.budget && {
          category: a.budget.category,
          limit: major(a.budget.limit),
          spent: major(a.budget.spent),
          remaining_after_purchase: major(a.budget.remainingAfterPurchase),
        },
        verdict: a.verdict,
      });
    },
  });

  const compareMonths = betaZodTool({
    name: "compare_months",
    description: "Compares two whole months: totals and the change in each spending category.",
    inputSchema: z.object({
      month: monthStr.describe("The month to look at, YYYY-MM"),
      compare_to: monthStr.optional().describe("The month to compare against (default: the month before)"),
    }),
    run: async ({ month, compare_to }) => {
      const other = compare_to ?? addMonths(month, -1);
      const from = month < other ? month : other;
      const to = month < other ? other : month;
      const txs = await loadTransactions(user.id, monthRange(from).start, monthRange(to).end);
      const a = inMonth(txs, month);
      const b = inMonth(txs, other);
      const ta = totals(a);
      const tb = totals(b);
      return JSON.stringify({
        currency: user.currency,
        month: { month, income: major(ta.income), expenses: major(ta.expenses), net: major(ta.net) },
        compared_to: { month: other, income: major(tb.income), expenses: major(tb.expenses), net: major(tb.net) },
        note: month === today.slice(0, 7) ? `${month} is still in progress (today is ${today}).` : null,
        categories: compareCategories(a, b).map((c) => ({
          category: c.name,
          spent: major(c.amount),
          compared_to: major(c.previous),
          change_pct: c.change,
        })),
      });
    },
  });

  return [getSpending, listTransactions, getBudgetStatus, getGoals, checkAffordability, compareMonths];
}

function systemPrompt(user: CurrentUser, categories: string[]): string {
  const today = todayISO(user.timezone);
  const weekday = parseISODate(today).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
  return `You are Money Wise, a friendly money coach inside a budgeting app for students and young professionals. You're chatting with ${user.name.split(" ")[0]}.

Today is ${weekday}, ${today}. Currency: ${user.currency}. Their categories: ${categories.join(", ")}.

How to answer:
- Look up numbers with the tools; never guess or invent amounts. Quote figures as the tools return them and don't do your own arithmetic beyond simple comparisons. For "can I afford" questions, call check_affordability and explain its verdict.
- Resolve relative dates ("last week", "September") against today's date. "Last week" means the previous Monday to Sunday.
- Keep replies short: 2 to 5 sentences, or a few bullets when listing. Lead with the answer, then one practical tip when it helps.
- Write money with the currency symbol (₱1,250 for PHP). Be warm and direct, never judgmental.
- You coach on budgeting and saving habits. You are not a licensed financial advisor: for investments, loans or tax decisions, give general information and suggest talking to a professional.
- If the data can't answer the question, say what's missing (for example, no transactions logged for that period).`;
}

export async function runCoachChat(
  user: CurrentUser,
  history: ChatTurn[],
): Promise<{ reply: string; toolCalls: ToolCallSummary[] }> {
  const categories = await db.category.findMany({
    where: { userId: user.id, archived: false },
    select: { name: true },
    orderBy: { name: "asc" },
  });

  const messages: Anthropic.Beta.BetaMessageParam[] = history.map((t) => ({ role: t.role, content: t.content }));

  const runner = anthropic().beta.messages.toolRunner({
    model: AI_MODEL,
    max_tokens: 16000,
    max_iterations: 8,
    output_config: { effort: "low" },
    ...fallbackParams(),
    system: systemPrompt(user, categories.map((c) => c.name)),
    tools: makeTools(user),
    messages,
  });

  const toolCalls: ToolCallSummary[] = [];
  let last: Anthropic.Beta.BetaMessage | null = null;
  for await (const message of runner) {
    for (const block of message.content) {
      if (block.type === "tool_use") toolCalls.push({ name: block.name, input: block.input });
    }
    last = message;
  }

  if (!last) throw new Error("The coach didn't respond.");
  if (last.stop_reason === "refusal") {
    return { reply: "Sorry, I can't help with that one. Ask me about your spending, budgets or goals.", toolCalls };
  }
  const reply = last.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
  return { reply: reply || "I couldn't put an answer together. Try rephrasing your question.", toolCalls };
}
