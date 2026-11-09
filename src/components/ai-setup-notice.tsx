import { Info } from "lucide-react";

/** Shown when no AI is connected: everything still works on Money Wise's own calculations. */
export function AISetupNotice() {
  return (
    <div className="mb-4 flex gap-3 rounded-xl border border-line bg-surface-2 p-4 text-sm text-ink-2">
      <Info className="mt-0.5 size-4 shrink-0 text-ink-2" aria-hidden />
      <div>
        <p className="font-medium text-ink">Free mode</p>
        <p className="mt-0.5">
          Money Wise is running on its own calculations, with no AI connected. Reports are written by built-in rules, and the coach
          answers common questions about your spending, budgets, goals and what you can afford. Connecting an Anthropic API key
          is optional and adds AI-written reports and free-form chat.
        </p>
      </div>
    </div>
  );
}
