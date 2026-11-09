"use client";

import { useState } from "react";
import { CornerDownLeft, Sparkles } from "lucide-react";
import { quickAdd } from "@/app/actions/transactions";
import { parseQuickEntry } from "@/lib/categorize";
import { formatMoney } from "@/lib/money";
import { ActionForm, SubmitButton } from "./action-form";
import { cn } from "./ui";

/** Type "Jollibee 189" and press Enter: the amount, merchant and category are filled in for you. */
export function QuickAdd({ currency, compact }: { currency: string; compact?: boolean }) {
  const [text, setText] = useState("");
  const entry = text.trim() ? parseQuickEntry(text) : null;

  return (
    <ActionForm action={quickAdd} onSuccess={() => setText("")}>
      <label htmlFor="quick-add" className="sr-only">
        Quick add a transaction
      </label>
      <div
        className={cn(
          "flex items-center gap-2 rounded-2xl border border-line-strong bg-surface p-1.5 pl-4 shadow-card transition-shadow focus-within:border-accent focus-within:ring-4 focus-within:ring-accent-soft",
          compact ? "" : "sm:p-2 sm:pl-5",
        )}
      >
        <Sparkles className="size-[18px] shrink-0 text-accent" aria-hidden />
        <input
          id="quick-add"
          name="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Log a transaction, like “Jollibee 189”"
          autoComplete="off"
          maxLength={200}
          className={cn("min-w-0 flex-1 bg-transparent text-ink placeholder:text-muted focus:outline-none", compact ? "text-[15px]" : "text-base")}
        />
        <SubmitButton pendingText="Adding">
          Add <CornerDownLeft className="size-3.5 opacity-60" aria-hidden />
        </SubmitButton>
      </div>
      <p className="mt-2 min-h-5 px-1 text-xs text-muted" aria-live="polite">
        {entry ? (
          entry.amount ? (
            <>
              <span className="font-medium text-ink-2">{formatMoney(entry.amount, currency)}</span>
              {entry.merchant && <> at {entry.merchant}</>}
              {", "}
              {entry.rule ? <span className="text-accent-text">{entry.rule.category}</span> : <span>category picked when you add it</span>}
            </>
          ) : (
            "Add an amount at the end."
          )
        ) : (
          "Try “grab to school 156” or “allowance 5k”. Merchants and categories are filled in for you."
        )}
      </p>
    </ActionForm>
  );
}
