// The free coach: answers common questions from the user's data with fixed sentence
// templates. Used when no AI is connected, and as a fallback when the AI call fails.
import "server-only";
import { db } from "./db";
import type { CurrentUser } from "./auth";
import { compareCategories, spendingByCategory, topMerchants, totals, type Tx } from "./analytics";
import { merchantKey } from "./categorize";
import { affordabilityFor, inclusiveRange } from "./coach-data";
import { parseQuestion, type Subject } from "./coach-intents";
import { formatDate, monthLabel, monthRange, parseISODate, todayISO } from "./dates";
import { buildMonthFacts, factsForAI, loadBudgetStatuses, loadGoalProjections, loadTransactions } from "./facts";
import { formatMoney, toMajor } from "./money";
import { templateReport } from "./report";
import type { ToolCallSummary } from "./ai/chat";

export type CoachAnswer = { reply: string; toolCalls: ToolCallSummary[] };

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function filterBySubject(txs: Tx[], subject: Subject): Tx[] {
  if (!subject) return txs;
  if (subject.kind === "category") return txs.filter((t) => t.categoryName === subject.name);
  const keys = new Set(subject.names.map(merchantKey));
  return txs.filter((t) => keys.has(merchantKey(t.merchant)));
}

function subjectLabel(subject: Subject): string | undefined {
  if (!subject) return undefined;
  return subject.kind === "category" ? subject.name : subject.label;
}

export async function runBasicCoach(user: CurrentUser, question: string): Promise<CoachAnswer> {
  const today = todayISO(user.timezone);
  const month = today.slice(0, 7);
  const money = (minor: number) => formatMoney(minor, user.currency);

  const [categories, goals] = await Promise.all([
    db.category.findMany({ where: { userId: user.id, archived: false }, select: { name: true, type: true } }),
    loadGoalProjections(user.id, parseISODate(today)),
  ]);
  // Expense categories first, so "gifts" means Gifts & Donations rather than Gifts Received.
  const categoryNames = [...categories.filter((c) => c.type === "expense"), ...categories.filter((c) => c.type === "income")].map((c) => c.name);
  const incomeCategories = new Set(categories.filter((c) => c.type === "income").map((c) => c.name));
  const intent = parseQuestion(question, {
    today,
    categories: categoryNames,
    goals: goals.filter((g) => !g.completed).map((g) => g.name),
  });

  switch (intent.kind) {
    case "afford": {
      if (!intent.amount) {
        return { reply: `How much is it? Ask me like “Can I afford ${money(300_000)} for a concert ticket?”`, toolCalls: [] };
      }
      const category = intent.subject?.kind === "category" ? intent.subject.name : undefined;
      const a = await affordabilityFor(user, intent.amount, category);
      const lead = {
        comfortable: `Yes, ${money(a.amount)} fits this month.`,
        tight: `You can, but it's tight.`,
        not_recommended: `I'd hold off on this one for now.`,
      }[a.verdict];
      const parts = [lead];
      const approx = (minor: number) => money(Math.round(minor / 100) * 100);
      const counted = [
        a.upcomingRecurringExpenses > 0 && `${money(a.upcomingRecurringExpenses)} in bills still due`,
        a.upcomingRecurringIncome > 0 && `${money(a.upcomingRecurringIncome)} of income still coming`,
        `about ${money(a.expectedEverydaySpending)} of everyday spending for the ${a.daysLeft} days left`,
      ].filter((x): x is string => Boolean(x));
      const context = `That accounts for ${joinList(counted)}.`;
      const withoutIt = a.leftAfterPurchase + a.amount;
      if (withoutIt < 0) {
        parts.push(
          `Even without it, you're on track to end the month about ${approx(-withoutIt)} short, so this would add to the gap. ${context}`,
        );
      } else {
        parts.push(
          a.leftAfterPurchase >= 0
            ? `After buying it you'd have about ${approx(a.leftAfterPurchase)} left at the end of the month. ${context}`
            : `After buying it you'd be about ${approx(-a.leftAfterPurchase)} short by the end of the month. ${context}`,
        );
      }
      if (a.usualGoalSavings > 0) {
        parts.push(
          a.leftAfterPurchaseAndSavings >= 0
            ? `You could still put your usual ${money(a.usualGoalSavings)} toward your goals.`
            : `It would eat into the ${money(a.usualGoalSavings)} you usually save for your goals each month.`,
        );
      }
      if (a.budget) {
        parts.push(
          a.budget.remainingAfterPurchase >= 0
            ? `Your ${a.budget.category} budget would still have ${money(a.budget.remainingAfterPurchase)} left.`
            : `It would put your ${a.budget.category} budget ${money(-a.budget.remainingAfterPurchase)} over.`,
        );
      }
      return {
        reply: parts.join(" "),
        toolCalls: [{ name: "check_affordability", input: { amount: toMajor(a.amount), ...(category ? { category } : {}) } }],
      };
    }

    case "spending": {
      const { start, end } = inclusiveRange(intent.period.start, intent.period.end);
      const txs = filterBySubject(await loadTransactions(user.id, start, end), intent.subject);
      const label = subjectLabel(intent.subject);
      const t = totals(txs);
      const toolCalls = [{ name: "get_spending", input: { start_date: intent.period.start, end_date: intent.period.end, ...(label ? { category: label } : {}) } }];

      if (intent.subject?.kind === "category" && incomeCategories.has(intent.subject.name)) {
        return {
          reply: t.income
            ? `You received ${money(t.income)} in ${intent.subject.name} ${intent.period.label}.`
            : `I don't see any ${intent.subject.name} income ${intent.period.label}.`,
          toolCalls,
        };
      }
      const count = txs.filter((x) => x.type === "expense").length;
      if (count === 0) {
        return { reply: `I don't see any spending${label ? ` on ${label}` : ""} ${intent.period.label}.`, toolCalls };
      }

      const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
      if (label) {
        const places = topMerchants(txs, 3);
        const placesText =
          intent.subject?.kind === "category" && places.length > 1
            ? ` Mostly ${joinList(places.map((m) => `${m.merchant} (${money(m.amount)})`))}.`
            : "";
        return {
          reply: `You spent ${money(t.expenses)} on ${label} ${intent.period.label}, across ${plural(count, "transaction")}.${placesText}`,
          toolCalls,
        };
      }
      const cats = spendingByCategory(txs).slice(0, 3);
      const places = topMerchants(txs, 3);
      const lines = [
        `You spent ${money(t.expenses)} ${intent.period.label}.`,
        `- Biggest categories: ${joinList(cats.map((c) => `${c.name} ${money(c.amount)} (${c.share}%)`))}`,
      ];
      if (places.length) {
        lines.push(`- Top places: ${joinList(places.map((m) => `${m.merchant} ${money(m.amount)} (${plural(m.count, "visit")})`))}`);
      }
      if (t.income > 0) lines.push(`- Money in: ${money(t.income)}`);
      return { reply: lines.join("\n"), toolCalls };
    }

    case "biggest": {
      const { start, end } = inclusiveRange(intent.period.start, intent.period.end);
      const txs = filterBySubject(await loadTransactions(user.id, start, end), intent.subject)
        .filter((t) => t.type === "expense")
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5);
      const label = subjectLabel(intent.subject);
      const toolCalls = [{ name: "list_transactions", input: { start_date: intent.period.start, end_date: intent.period.end, ...(label ? { category: label } : {}) } }];
      if (!txs.length) return { reply: `I don't see any expenses${label ? ` on ${label}` : ""} ${intent.period.label}.`, toolCalls };
      return {
        reply: [
          `Your biggest expenses${label ? ` on ${label}` : ""} ${intent.period.label}:`,
          ...txs.map((t) => `- ${money(t.amount)}: ${t.note || t.merchant || t.categoryName} (${t.categoryName}, ${formatDate(t.date)})`),
        ].join("\n"),
        toolCalls,
      };
    }

    case "budgets": {
      const { start, end } = monthRange(month);
      const statuses = await loadBudgetStatuses(user.id, month, await loadTransactions(user.id, start, end), today);
      const toolCalls = [{ name: "get_budget_status", input: { month } }];
      if (!statuses.length) {
        return { reply: `You haven't set any budgets for ${monthLabel(month)}. Add a few on the Budgets page and I'll keep an eye on them.`, toolCalls };
      }
      const daysLeft = Number(monthRange(month).end.getTime() - parseISODate(today).getTime()) / 86_400_000 - 1;
      const worrying = statuses.filter((s) => s.state !== "ok");
      if (!worrying.length) {
        const top = statuses[0];
        return {
          reply: `All ${statuses.length} budgets are on track. Nice! The most used is ${top.categoryName} at ${top.pct}% (${money(top.spent)} of ${money(top.limit)}).`,
          toolCalls,
        };
      }
      const lines = ["Here's what to watch this month:"];
      for (const s of worrying) {
        if (s.state === "over") lines.push(`- **${s.categoryName}** is over by ${money(-s.remaining)} (${money(s.spent)} of ${money(s.limit)}).`);
        else if (s.state === "warning") lines.push(`- **${s.categoryName}** has used ${s.pct}% (${money(s.spent)} of ${money(s.limit)}) with ${daysLeft} days left.`);
        else lines.push(`- **${s.categoryName}** is on pace for ${money(s.projected)}, above its ${money(s.limit)} budget.`);
      }
      const ok = statuses.length - worrying.length;
      if (ok) lines.push(`The other ${ok} ${ok === 1 ? "is" : "are"} on track.`);
      return { reply: lines.join("\n"), toolCalls };
    }

    case "goals": {
      const toolCalls = [{ name: "get_goals", input: {} }];
      const open = goals.filter((g) => !g.completed);
      if (!open.length) {
        return {
          reply: goals.length
            ? "You've reached all your goals. Time to set a new one on the Goals page!"
            : `You don't have any savings goals yet. Create one on the Goals page, like “New laptop, ${money(4_500_000)} by June”.`,
          toolCalls,
        };
      }
      const chosen = intent.goalName ? open.filter((g) => g.name === intent.goalName) : open.slice(0, 3);
      const lines = chosen.map((g) => {
        let text = `**${g.name}**: ${money(g.savedAmount)} of ${money(g.targetAmount)} (${g.pct}%).`;
        if (g.monthlyRate === 0) {
          text += " You haven't added savings to it recently, so I can't project a finish date yet.";
          if (g.requiredMonthly) text += ` To hit your deadline, aim for ${money(g.requiredMonthly)} a month.`;
        } else if (g.onTrack === false) {
          text += ` At ${money(g.monthlyRate)} a month you'd finish around ${formatDate(g.projectedDate!, "long")}, after your ${formatDate(g.deadline!, "long")} deadline. Saving ${money(g.requiredMonthly ?? 0)} a month would get you there on time.`;
        } else {
          text += ` At ${money(g.monthlyRate)} a month you'll get there around ${formatDate(g.projectedDate!, "long")}${
            g.deadline ? `, before your ${formatDate(g.deadline, "long")} deadline` : ""
          }.`;
        }
        return chosen.length > 1 ? `- ${text}` : text;
      });
      return { reply: lines.join("\n"), toolCalls };
    }

    case "compare": {
      const f = await buildMonthFacts(user, month);
      const toolCalls = [{ name: "compare_months", input: { month } }];
      const change = f.expenseChange;
      const when = f.inProgress ? "at the same point last month" : "last month";
      let reply = `So far this month you've spent ${money(f.totals.expenses)}, compared with ${money(f.previousTotals.expenses)} ${when}`;
      reply += change === null ? "." : change === 0 ? ", about the same." : `, ${Math.abs(change)}% ${change > 0 ? "more" : "less"}.`;
      const changes = compareCategories(
        f.history.filter((t) => t.date >= monthRange(month).start && t.date <= parseISODate(today)),
        f.history.filter(
          (t) =>
            t.date >= monthRange(f.previousMonth).start &&
            t.date < monthRange(f.previousMonth).end &&
            (!f.inProgress || t.date.getUTCDate() <= f.elapsedDays),
        ),
      ).filter((c) => c.previous > 0 && c.amount > 0 && c.change !== null);
      const up = [...changes].sort((a, b) => b.diff - a.diff)[0];
      const down = [...changes].sort((a, b) => a.diff - b.diff)[0];
      if (up && up.diff > 0) reply += ` The biggest jump is ${up.name}: ${money(up.amount)}, up ${up.change}%.`;
      if (down && down.diff < 0) reply += ` You cut back most on ${down.name}: ${money(down.amount)}, down ${Math.abs(down.change!)}%.`;
      return { reply, toolCalls };
    }

    case "summary": {
      const f = await buildMonthFacts(user, month);
      const report = templateReport(factsForAI(f, user.name));
      const lines = [report.headline, report.summary];
      if (report.watchouts[0]) lines.push(`- Watch: ${report.watchouts[0]}`);
      if (report.actions[0]) lines.push(`- Try: ${report.actions[0]}`);
      return {
        reply: lines.join("\n"),
        toolCalls: [
          { name: "get_spending", input: { start_date: `${month}-01`, end_date: today } },
          { name: "get_budget_status", input: { month } },
        ],
      };
    }

    case "help":
      return {
        reply: [
          "I can answer questions like these:",
          `- Can I afford ${money(300_000)} for a concert this month?`,
          "- How much did I spend on transport in September?",
          "- Where did my money go last week?",
          "- What were my biggest expenses this month?",
          "- Which budget should I worry about?",
          "- Am I on track for my savings goal?",
          "- How am I doing this month?",
        ].join("\n"),
        toolCalls: [],
      };
  }
}
