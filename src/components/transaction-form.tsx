"use client";

import { useState } from "react";
import { saveTransaction } from "@/app/actions/transactions";
import type { TxType } from "@/lib/categories";
import { ActionForm, SubmitButton } from "./action-form";
import { Label, cn, inputClass } from "./ui";

export type CategoryOption = { id: string; name: string; icon: string; type: string };

export function TransactionForm({
  categories,
  today,
  initial,
}: {
  categories: CategoryOption[];
  today: string;
  initial?: { id: string; type: TxType; amount: string; categoryId: string; date: string; note: string };
}) {
  const [type, setType] = useState<TxType>(initial?.type ?? "expense");
  const options = categories.filter((c) => c.type === type);

  return (
    <ActionForm action={saveTransaction} resetOnSuccess={!initial} className="space-y-4">
      {initial && <input type="hidden" name="id" value={initial.id} />}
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <div>
          <Label htmlFor="tx-amount">Amount</Label>
          <input
            id="tx-amount"
            name="amount"
            inputMode="decimal"
            required
            placeholder="0.00"
            defaultValue={initial?.amount}
            className={inputClass}
          />
        </div>
        <div>
          <Label htmlFor="tx-date">Date</Label>
          <input id="tx-date" name="date" type="date" required defaultValue={initial?.date ?? today} max="2100-12-31" className={inputClass} />
        </div>
        <div>
          <Label htmlFor="tx-category">Category</Label>
          <select
            id="tx-category"
            name="categoryId"
            required
            key={type}
            defaultValue={initial && initial.type === type ? initial.categoryId : ""}
            className={inputClass}
          >
            <option value="" disabled>
              Choose…
            </option>
            {options.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="tx-note">Note or merchant</Label>
          <input id="tx-note" name="note" maxLength={200} placeholder="e.g. Jollibee" defaultValue={initial?.note} className={inputClass} />
        </div>
      </div>
      <SubmitButton pendingText="Saving…">{initial ? "Save changes" : "Add transaction"}</SubmitButton>
    </ActionForm>
  );
}
