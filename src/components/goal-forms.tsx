"use client";

import { contribute, createGoal } from "@/app/actions/goals";
import { ActionForm, SubmitButton } from "./action-form";
import { Label, cn, inputClass } from "./ui";

export function CreateGoalForm() {
  return (
    <ActionForm action={createGoal} className="space-y-4">
      <div className="grid grid-cols-[4.5rem_1fr] gap-3">
        <div>
          <Label htmlFor="goal-icon">Icon</Label>
          <input id="goal-icon" name="icon" defaultValue="💻" maxLength={4} className={cn(inputClass, "text-center")} />
        </div>
        <div>
          <Label htmlFor="goal-name">Goal</Label>
          <input id="goal-name" name="name" required maxLength={60} placeholder="New laptop" className={inputClass} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="goal-target">Target amount</Label>
          <input id="goal-target" name="target" required inputMode="decimal" placeholder="45,000" className={inputClass} />
        </div>
        <div>
          <Label htmlFor="goal-deadline">Deadline (optional)</Label>
          <input id="goal-deadline" name="deadline" type="date" className={inputClass} />
        </div>
      </div>
      <div>
        <Label htmlFor="goal-initial">Already saved (optional)</Label>
        <input id="goal-initial" name="initial" inputMode="decimal" placeholder="0" className={inputClass} />
      </div>
      <SubmitButton pendingText="Creating…">Create goal</SubmitButton>
    </ActionForm>
  );
}

export function ContributeForm({ goalId, goalName }: { goalId: string; goalName: string }) {
  return (
    <ActionForm action={contribute} className="mt-4">
      <input type="hidden" name="goalId" value={goalId} />
      <div className="flex flex-wrap items-center gap-2">
        <input
          name="amount"
          inputMode="decimal"
          required
          placeholder="Amount"
          aria-label={`Amount for ${goalName}`}
          className={cn(inputClass, "w-32 flex-1 sm:flex-none")}
        />
        <select name="kind" aria-label="Add or withdraw" className={cn(inputClass, "w-auto")}>
          <option value="add">Add savings</option>
          <option value="withdraw">Withdraw</option>
        </select>
        <SubmitButton variant="secondary" pendingText="Saving…">
          Save
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
