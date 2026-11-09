"use client";

import { useState } from "react";
import { createRule } from "@/app/actions/recurring";
import type { TxType } from "@/lib/categories";
import { ActionForm, SubmitButton } from "./action-form";
import { Label, cn, inputClass } from "./ui";
import type { CategoryOption } from "./transaction-form";

export function RecurringForm({ categories, today }: { categories: CategoryOption[]; today: string }) {
  const [type, setType] = useState<TxType>("expense");
  return (
    <ActionForm action={createRule} className="space-y-4">
      <input type="hidden" name="type" value={type} />
      <div role="radiogroup" aria-label="Type" className="inline-flex rounded-xl bg-surface-2 p-1">
        {(["expense", "income"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={type === t}
            onClick={() => setType(t)}
            className={cn(
              "rounded-lg px-4 py-1.5 text-sm capitalize transition-colors",
              type === t ? "bg-surface font-medium text-ink shadow-card" : "text-ink-2 hover:text-ink",
            )}
          >
            {t}
          </button>
        ))}
      </div>
      <div>
        <Label htmlFor="rule-note">Name</Label>
        <input
          id="rule-note"
          name="note"
          required
          maxLength={80}
          placeholder={type === "expense" ? "Netflix" : "Monthly allowance"}
          className={inputClass}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="rule-amount">Amount</Label>
          <input id="rule-amount" name="amount" required inputMode="decimal" placeholder="0.00" className={inputClass} />
        </div>
        <div>
          <Label htmlFor="rule-category">Category</Label>
          <select id="rule-category" name="categoryId" required key={type} defaultValue="" className={inputClass}>
            <option value="" disabled>
              Choose…
            </option>
            {categories
              .filter((c) => c.type === type)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </div>
        <div>
          <Label htmlFor="rule-frequency">Repeats</Label>
          <select id="rule-frequency" name="frequency" defaultValue="monthly" className={inputClass}>
            <option value="monthly">Monthly</option>
            <option value="weekly">Weekly</option>
          </select>
        </div>
        <div>
          <Label htmlFor="rule-start">Next date</Label>
          <input id="rule-start" name="startDate" type="date" required defaultValue={today} className={inputClass} />
        </div>
      </div>
      <p className="text-xs text-muted">It&apos;s logged automatically on each date. A past date logs the missed ones too.</p>
      <SubmitButton pendingText="Saving…">Add recurring item</SubmitButton>
    </ActionForm>
  );
}
