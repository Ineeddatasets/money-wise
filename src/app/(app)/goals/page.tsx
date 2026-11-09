import type { Metadata } from "next";
import { Target, Trash } from "lucide-react";
import { deleteGoal } from "@/app/actions/goals";
import { loadGoalProjections } from "@/lib/facts";
import { formatDate, parseISODate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { loadPageUser } from "@/lib/page";
import { Card, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { GoalMeter } from "@/components/meters";
import { ConfirmButton } from "@/components/action-form";
import { ContributeForm, CreateGoalForm } from "@/components/goal-forms";

export const metadata: Metadata = { title: "Goals" };

export default async function GoalsPage() {
  const { user, today } = await loadPageUser();
  const goals = await loadGoalProjections(user.id, parseISODate(today));
  const c = user.currency;
  const open = goals.filter((g) => !g.completed);
  const done = goals.filter((g) => g.completed);

  return (
    <div>
      <PageHeader title="Savings goals" subtitle="Give your savings a job. Money Wise projects when you'll get there at your current pace." />
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          {open.length === 0 && done.length === 0 && (
            <EmptyState icon={Target} title="No goals yet">
              Start with one, like a new laptop, an emergency fund or a trip.
            </EmptyState>
          )}
          {open.map((g) => (
            <Card key={g.id}>
              <GoalMeter goal={g} currency={c} />
              <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-line sm:grid-cols-3">
                <div className="bg-surface-2/50 px-4 py-3">
                  <dt className="text-xs text-muted">Still needed</dt>
                  <dd className="tabular mt-0.5 font-display text-lg font-semibold tracking-tight text-ink">{formatMoney(g.remaining, c)}</dd>
                </div>
                <div className="bg-surface-2/50 px-4 py-3">
                  <dt className="text-xs text-muted">Your pace, last 90 days</dt>
                  <dd className="tabular mt-0.5 font-display text-lg font-semibold tracking-tight text-ink">{formatMoney(g.monthlyRate, c)}/mo</dd>
                </div>
                {g.requiredMonthly !== null && (
                  <div className="col-span-2 bg-surface-2/50 px-4 py-3 sm:col-span-1">
                    <dt className="text-xs text-muted">Needed for the deadline</dt>
                    <dd className="tabular mt-0.5 font-display text-lg font-semibold tracking-tight text-ink">{formatMoney(g.requiredMonthly, c)}/mo</dd>
                  </div>
                )}
              </dl>
              <div className="flex items-end justify-between gap-3">
                <ContributeForm goalId={g.id} goalName={g.name} />
                <ConfirmButton
                  action={deleteGoal}
                  fields={{ id: g.id }}
                  confirmText={`Delete the goal “${g.name}” and its history?`}
                  title="Delete goal"
                >
                  <Trash className="size-4" />
                </ConfirmButton>
              </div>
            </Card>
          ))}
          {done.length > 0 && (
            <Card>
              <CardHeader title="Reached" subtitle="Goals you've completed" />
              <ul className="divide-y divide-line">
                {done.map((g) => (
                  <li key={g.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="flex items-center gap-2.5 text-ink">
                      <span aria-hidden>{g.icon}</span> {g.name}
                    </span>
                    <span className="flex items-center gap-2 text-ink-2">
                      {formatMoney(g.targetAmount, c)}
                      <ConfirmButton action={deleteGoal} fields={{ id: g.id }} confirmText={`Remove “${g.name}”?`} title="Remove goal">
                        <Trash className="size-4" />
                      </ConfirmButton>
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
        <Card className="h-fit lg:col-span-2">
          <CardHeader title="New goal" subtitle={`e.g. New laptop, ${formatMoney(4_500_000, c)} by ${formatDate(parseISODate(`${Number(today.slice(0, 4)) + 1}-06-30`), "long")}`} />
          <CreateGoalForm />
        </Card>
      </div>
    </div>
  );
}
