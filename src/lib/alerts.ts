// Turns the month's facts into short, actionable alerts for the dashboard.
import type { MonthFacts } from "./facts";
import { isOptionalSubscription } from "./analytics";
import { formatDate } from "./dates";
import { formatMoney } from "./money";

export type Alert = {
  id: string;
  tone: "critical" | "warning" | "info";
  text: string;
  href?: string;
};

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function buildAlerts(
  f: MonthFacts,
  upcoming: { note: string; amount: number; type: string; nextDate: Date }[],
): Alert[] {
  const money = (minor: number) => formatMoney(minor, f.currency);
  const alerts: Alert[] = [];

  for (const b of f.budgets) {
    if (b.state === "over") {
      alerts.push({
        id: `budget-${b.categoryId}`,
        tone: "critical",
        text: `${b.categoryName} is over budget by ${money(-b.remaining)} (${money(b.spent)} of ${money(b.limit)}).`,
        href: "/budgets",
      });
    } else if (b.state === "warning") {
      const when = f.inProgress ? `, and it's only the ${ordinal(f.elapsedDays)}` : "";
      alerts.push({
        id: `budget-${b.categoryId}`,
        tone: "warning",
        text: `You've used ${b.pct}% of your ${b.categoryName} budget${when}.`,
        href: "/budgets",
      });
    } else if (b.state === "pace") {
      alerts.push({
        id: `budget-${b.categoryId}`,
        tone: "warning",
        text: `At this pace ${b.categoryName} will reach ${money(b.projected)} by month end, over its ${money(b.limit)} budget.`,
        href: "/budgets",
      });
    }
  }

  for (const a of f.anomalies.slice(0, 2)) {
    alerts.push({
      id: `anomaly-${a.txId}`,
      tone: "warning",
      text: `This ${money(a.amount)} ${a.categoryName} expense${a.merchant ? ` (${a.merchant})` : ""} on ${formatDate(a.date)} is ${a.ratio}x your usual. Was this planned?`,
      href: "/transactions",
    });
  }

  for (const s of f.subscriptions.slice(0, 2)) {
    alerts.push({
      id: `sub-${s.merchant}`,
      tone: "info",
      text: isOptionalSubscription(s)
        ? `${s.merchant} has charged ${money(s.amount)} ${s.occurrences} months in a row. Still using it?`
        : `${s.merchant} (${money(s.amount)}) repeats every month but isn't tracked as recurring yet.`,
      href: "/recurring",
    });
  }

  for (const r of upcoming.slice(0, 3)) {
    alerts.push({
      id: `upcoming-${r.note}-${r.nextDate.toISOString()}`,
      tone: "info",
      text: `${r.note} (${r.type === "income" ? "+" : ""}${money(r.amount)}) is due ${formatDate(r.nextDate)}.`,
      href: "/recurring",
    });
  }

  const goal = f.primaryGoal;
  if (goal && goal.onTrack === false && goal.requiredMonthly) {
    alerts.push({
      id: `goal-${goal.id}`,
      tone: "warning",
      text: `${goal.name} is behind schedule. Saving ${money(goal.requiredMonthly)}/month would get you there by the deadline.`,
      href: "/goals",
    });
  }

  return alerts;
}
