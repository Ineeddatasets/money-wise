// Budget and goal meters. Status color always comes with an icon and a text label.
import { CircleCheck, CircleX, TrendingUp, TriangleAlert } from "lucide-react";
import type { BudgetState, BudgetStatus, GoalProjection } from "@/lib/analytics";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { CategoryIcon } from "./category-icon";
import { cn } from "./ui";

const STATE: Record<BudgetState, { label: string; bar: string; text: string; Icon: typeof CircleCheck }> = {
  ok: { label: "On track", bar: "bg-good", text: "text-good-text", Icon: CircleCheck },
  pace: { label: "Spending fast", bar: "bg-warning", text: "text-warning-text", Icon: TrendingUp },
  warning: { label: "Almost used", bar: "bg-warning", text: "text-warning-text", Icon: TriangleAlert },
  over: { label: "Over budget", bar: "bg-critical", text: "text-critical-text", Icon: CircleX },
};

export function BudgetMeter({ budget, currency }: { budget: BudgetStatus; currency: string }) {
  const s = STATE[budget.state];
  return (
    <div className="flex items-start gap-3">
      <CategoryIcon name={budget.categoryName} emoji={budget.icon} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="truncate text-[15px] font-medium text-ink">{budget.categoryName}</span>
          <span className="tabular shrink-0 text-sm text-muted">
            <span className="font-medium text-ink">{formatMoney(budget.spent, currency)}</span> of {formatMoney(budget.limit, currency)}
          </span>
        </div>
        <div
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.min(budget.pct, 100)}
          aria-label={`${budget.categoryName} budget used`}
        >
          <div className={cn("h-full rounded-full", s.bar)} style={{ width: `${Math.min(100, budget.pct)}%` }} />
        </div>
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs">
          <span className={cn("inline-flex items-center gap-1 font-medium", s.text)}>
            <s.Icon className="size-3.5" aria-hidden /> {s.label}, {budget.pct}%
          </span>
          <span className="text-muted">
            {budget.state === "pace"
              ? `On pace for ${formatMoney(budget.projected, currency)}`
              : budget.remaining >= 0
                ? `${formatMoney(budget.remaining, currency)} left`
                : `${formatMoney(-budget.remaining, currency)} over`}
          </span>
        </div>
      </div>
    </div>
  );
}

export function GoalMeter({ goal, currency, compact }: { goal: GoalProjection; currency: string; compact?: boolean }) {
  let status: { text: string; tone: string };
  if (goal.completed) status = { text: "Goal reached", tone: "text-good-text" };
  else if (goal.monthlyRate === 0) status = { text: "Add savings to see a finish date", tone: "text-muted" };
  else if (goal.onTrack === false) status = { text: `Finishes ${formatDate(goal.projectedDate!, "long")}, after the deadline`, tone: "text-warning-text" };
  else status = { text: `On track for ${formatDate(goal.projectedDate!, "long")}`, tone: "text-ink-2" };

  return (
    <div className="flex items-start gap-3">
      <span className={cn("flex shrink-0 items-center justify-center bg-accent-soft", compact ? "size-9 rounded-xl text-base" : "size-11 rounded-2xl text-lg")} aria-hidden>
        {goal.icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className={cn("truncate font-medium text-ink", compact ? "text-[15px]" : "t-heading")}>{goal.name}</span>
          <span className="tabular shrink-0 text-sm text-muted">
            <span className="font-medium text-ink">{formatMoney(goal.savedAmount, currency)}</span> of{" "}
            {formatMoney(goal.targetAmount, currency)}
          </span>
        </div>
        <div
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={goal.pct}
          aria-label={`${goal.name} progress`}
        >
          <div className="h-full rounded-full bg-accent" style={{ width: `${goal.pct}%` }} />
        </div>
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs">
          <span className={cn("font-medium", status.tone)}>{status.text}</span>
          <span className="text-muted">
            {goal.pct}%{goal.deadline && !goal.completed ? `, due ${formatDate(goal.deadline, "long")}` : ""}
          </span>
        </div>
      </div>
    </div>
  );
}
