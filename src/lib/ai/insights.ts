import "server-only";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AI_MODEL, anthropic, fallbackParams } from "./client";
import { CoachReportSchema, type CoachReport } from "../report";
import type { AIFacts } from "../facts";

const SYSTEM_PROMPT = `You are Money Wise, a warm and practical money coach for students and young professionals. You turn a month of budgeting data into advice the reader can act on this week.

You receive a JSON object of facts that our backend computed from the user's transactions. Those facts are the only source of numbers you may use:
- Quote amounts, percentages, counts and dates exactly as they appear in the facts. Do not add, subtract, average or convert them yourself. If a number you would like to say is not in the facts, say it in words instead ("a bit more than last month").
- Write money with the currency given in the facts (for PHP, "₱8,400"), without decimals for whole amounts.
- When the month is in progress, compare against the same point last month, as described by comparison_basis.

Style: friendly, specific and encouraging, never preachy. Talk to the user as "you", and use their first name at most once. Name the actual categories, merchants and days from the facts. Short sentences, no jargon, no emoji.

The challenge should come from the facts' challenges list when it has items: pick the most motivating one and keep its estimated savings and goal impact. If the list is empty, suggest a simple habit without numbers.`;

export async function writeReportWithAI(facts: AIFacts): Promise<CoachReport> {
  const response = await anthropic().beta.messages.parse({
    model: AI_MODEL,
    max_tokens: 16000,
    output_config: { effort: "medium", format: betaZodOutputFormat(CoachReportSchema) },
    ...fallbackParams(),
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: `Write my monthly insight report from these facts.\n\n<facts>\n${JSON.stringify(facts, null, 2)}\n</facts>`,
      },
    ],
  });

  if (response.stop_reason === "refusal") throw new Error("The AI declined to write this report.");
  if (!response.parsed_output) throw new Error(`The AI returned no report (stop reason: ${response.stop_reason}).`);
  return response.parsed_output;
}
