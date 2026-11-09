// The monthly coach report: its shape, and a rule-based writer used when AI is off.
import { z } from "zod";
import type { AIFacts } from "./facts";
import { formatMoney, toMinor } from "./money";
import { formatDate, parseISODate } from "./dates";

export const CoachReportSchema = z.object({
  headline: z.string().describe("One sentence, at most 25 words: the single most useful insight this month."),
  summary: z.string().describe("Two or three sentences summarizing the month."),
  wins: z.array(z.string()).describe("One to three short bullets about what went well."),
  watchouts: z.array(z.string()).describe("One to three short bullets about problem areas."),
  actions: z.array(z.string()).describe("Two or three concrete next steps."),
  challenge: z.object({
    title: z.string(),
    description: z.string().describe("One or two sentences, including the savings estimate when there is one."),
  }),
});

export type CoachReport = z.infer<typeof CoachReportSchema>;

export type StoredReport = CoachReport & {
  grounding?: { checked: number; unverified: string[] };
  note?: string;
};

/** Writes a report from the facts with fixed sentence templates. No AI involved. */
export function templateReport(f: AIFacts): CoachReport {
  const money = (major: number) => formatMoney(toMinor(major), f.currency);
  const t = f.totals;
  const topCategory = f.categories.find((c) => c.spent > 0);
  const period = f.month_in_progress ? "so far this month" : `in ${f.month}`;

  let headline = `You've logged ${money(t.expenses)} of spending ${period}.`;
  if (f.expense_change_pct !== null && f.expense_change_pct !== 0) {
    const dir = f.expense_change_pct > 0 ? "more" : "less";
    const vs = f.month_in_progress ? "than at the same point last month" : "than the month before";
    headline = `You spent ${Math.abs(f.expense_change_pct)}% ${dir} ${vs}: ${money(t.expenses)} ${period}.`;
  }

  const summaryParts = [`Income ${period} is ${money(t.income)} and spending is ${money(t.expenses)}, leaving ${money(t.net_saved)}.`];
  if (t.savings_rate_pct !== null) summaryParts.push(`That's a savings rate of ${t.savings_rate_pct}%.`);
  if (topCategory) {
    summaryParts.push(`${topCategory.category} is your biggest category at ${money(topCategory.spent)} (${topCategory.share_of_spending_pct}% of spending).`);
  }

  const wins: string[] = [];
  if (t.savings_rate_pct !== null && t.savings_rate_pct >= 20) wins.push(`You're keeping ${t.savings_rate_pct}% of your income.`);
  for (const c of f.categories) {
    if (wins.length >= 3) break;
    if (c.change_pct !== null && c.change_pct <= -15 && c.previous_period > 0) {
      wins.push(`${c.category} is down ${Math.abs(c.change_pct)}% (${money(c.previous_period)} → ${money(c.spent)}).`);
    }
  }
  const onTrackBudgets = f.budgets.filter((b) => b.status === "ok").length;
  if (wins.length < 3 && onTrackBudgets > 0) wins.push(`${onTrackBudgets} of ${f.budgets.length} budgets are on track.`);
  const onTrackGoal = f.goals.find((g) => g.on_track);
  if (wins.length < 3 && onTrackGoal?.projected_completion) {
    wins.push(`${onTrackGoal.goal} is on track for ${formatDate(parseISODate(onTrackGoal.projected_completion), "long")}.`);
  }
  if (wins.length === 0) wins.push(`You've tracked ${f.transaction_count} transactions. Knowing where money goes is step one.`);

  const watchouts: string[] = [];
  for (const b of f.budgets) {
    if (watchouts.length >= 3) break;
    if (b.status === "over") watchouts.push(`${b.category} is over budget: ${money(b.spent)} of ${money(b.limit)}.`);
    else if (b.status === "warning") watchouts.push(`${b.category} has used ${b.used_pct}% of its ${money(b.limit)} budget.`);
    else if (b.status === "pace") watchouts.push(`${b.category} is on pace for ${money(b.projected_month_end)}, above its ${money(b.limit)} budget.`);
  }
  if (watchouts.length < 3 && f.food_delivery && f.food_delivery.change_pct !== null && f.food_delivery.change_pct >= 20) {
    watchouts.push(`Food delivery is up ${f.food_delivery.change_pct}%: ${f.food_delivery.orders} orders, ${money(f.food_delivery.spent)}.`);
  }
  for (const c of f.categories) {
    if (watchouts.length >= 3) break;
    if (c.change_pct !== null && c.change_pct >= 25 && c.difference > 0 && !watchouts.some((w) => w.startsWith(c.category))) {
      watchouts.push(`${c.category} is up ${c.change_pct}% (${money(c.previous_period)} → ${money(c.spent)}).`);
    }
  }
  const anomaly = f.unusual_expenses[0];
  if (watchouts.length < 3 && anomaly) {
    watchouts.push(`${money(anomaly.amount)} at ${anomaly.merchant || anomaly.category} is ${anomaly.times_usual}x your usual ${anomaly.category} expense.`);
  }
  if (watchouts.length === 0) watchouts.push("Nothing alarming this month. Keep logging so the coach can spot trends.");

  const actions = f.challenges.slice(0, 3).map((c) => {
    const per = c.savings_period === "per month" ? "/month" : "";
    const goal = c.goal_impact ? `, reaching ${c.goal_impact.goal} about ${c.goal_impact.weeks_sooner} weeks sooner` : "";
    return `${c.title}: save about ${money(c.estimated_savings)}${per}${goal}.`;
  });
  if (actions.length < 2 && f.budgets.length === 0) actions.push("Set a budget for your top 3 categories so alerts can warn you early.");
  if (actions.length < 2 && f.goals.length === 0) actions.push("Create a savings goal so every peso saved has a job.");
  if (actions.length < 2) actions.push("Log expenses the same day. Quick-add makes it a 5-second habit.");

  const top = f.challenges[0];
  const challenge = top
    ? {
        title: top.title,
        description: `${top.detail} Estimated savings: ${money(top.estimated_savings)}${top.savings_period === "per month" ? " per month" : ""}.${
          top.goal_impact ? ` That gets you to ${top.goal_impact.goal} about ${top.goal_impact.weeks_sooner} weeks sooner.` : ""
        }`,
      }
    : { title: "Log everything for 7 days", description: "Track every expense for a week to give your coach a clear picture." };

  return { headline, summary: summaryParts.join(" "), wins, watchouts, actions, challenge };
}
