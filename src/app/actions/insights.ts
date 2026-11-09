"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { isMonthKey } from "@/lib/dates";
import { generateInsight } from "@/lib/insights";
import { rateLimit } from "@/lib/rate-limit";
import { str, type ActionState } from "@/lib/forms";

export async function generateInsightAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const month = str(fd, "month", 7);
  if (!isMonthKey(month)) return { error: "Invalid month." };
  if (!rateLimit(`insight:${user.id}`, 10, 60 * 60 * 1000).ok) {
    return { error: "You've generated a lot of reports this hour. Try again later." };
  }
  const { source } = await generateInsight(user, month);
  revalidatePath("/insights");
  revalidatePath("/dashboard");
  return { ok: true, message: source === "ai" ? "Your coach wrote a fresh report." : "Report updated." };
}
