import type { Metadata } from "next";
import { addMonths, monthLabel } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { aiEnabled } from "@/lib/ai/client";
import { loadPageUser } from "@/lib/page";
import { PageHeader } from "@/components/ui";
import { ChatPanel } from "@/components/chat-panel";
import { AISetupNotice } from "@/components/ai-setup-notice";

export const metadata: Metadata = { title: "Ask the coach" };

export default async function CoachPage() {
  const { user, currentMonth } = await loadPageUser();
  const mode = aiEnabled() ? "ai" : "basic";
  const lastMonth = monthLabel(addMonths(currentMonth, -1)).split(" ")[0];
  const suggestions = [
    `Can I afford a ${formatMoney(300_000, user.currency)} concert ticket this month?`,
    "Where did my money go last week?",
    `How much did I spend on transport in ${lastMonth}?`,
    "Am I on track for my savings goal?",
    "Which budget should I worry about?",
    "How am I doing this month?",
  ];

  return (
    <div className="max-w-3xl">
      <PageHeader title="Ask the coach" subtitle="Chat with your finances. Answers come from your own data, looked up live." />
      {mode === "basic" && <AISetupNotice />}
      <ChatPanel suggestions={suggestions} mode={mode} currency={user.currency} />
      <p className="mt-3 text-xs text-muted">
        The coach gives budgeting guidance, not licensed financial advice. Every number is calculated by Money Wise.
      </p>
    </div>
  );
}
