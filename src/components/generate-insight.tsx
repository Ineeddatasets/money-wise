"use client";

import { Sparkles } from "lucide-react";
import { generateInsightAction } from "@/app/actions/insights";
import { ActionForm, SubmitButton } from "./action-form";

export function GenerateInsightButton({
  month,
  label = "Write my report",
  variant = "primary",
}: {
  month: string;
  label?: string;
  variant?: "primary" | "secondary";
}) {
  return (
    <ActionForm action={generateInsightAction} resetOnSuccess={false}>
      <input type="hidden" name="month" value={month} />
      <SubmitButton variant={variant} pendingText="Your coach is writing…">
        <Sparkles className="size-4" aria-hidden /> {label}
      </SubmitButton>
    </ActionForm>
  );
}
