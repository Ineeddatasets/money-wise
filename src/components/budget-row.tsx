"use client";

import { setBudget } from "@/app/actions/budgets";
import { ActionForm, SubmitButton } from "./action-form";
import { cn, inputClass } from "./ui";

export function BudgetInput({
  categoryId,
  categoryName,
  month,
  limit,
}: {
  categoryId: string;
  categoryName: string;
  month: string;
  limit: string;
}) {
  return (
    <ActionForm action={setBudget} resetOnSuccess={false} className="w-full sm:w-auto">
      <input type="hidden" name="categoryId" value={categoryId} />
      <input type="hidden" name="month" value={month} />
      <div className="flex items-center gap-2">
        <input
          name="amount"
          inputMode="decimal"
          defaultValue={limit}
          placeholder="No limit"
          aria-label={`${categoryName} monthly budget`}
          className={cn(inputClass, "w-full sm:w-32")}
        />
        <SubmitButton variant="secondary" pendingText="…">
          Save
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
