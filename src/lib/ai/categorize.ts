import "server-only";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AI_MODEL, anthropic, fallbackParams } from "./client";
import type { TxType } from "../categories";

/**
 * Picks a category for a free-text entry that the keyword rules didn't recognize,
 * e.g. "Tropical Hut 245" -> Food. Returns null if the AI call fails.
 */
export async function categorizeWithAI(
  description: string,
  categories: { name: string; type: TxType }[],
): Promise<{ category: string; type: TxType } | null> {
  const names = [...new Set(categories.map((c) => c.name))];
  if (names.length === 0 || !description.trim()) return null;

  const Schema = z.object({
    category: z.enum(names as [string, ...string[]]),
    type: z.enum(["income", "expense"]),
  });

  try {
    const response = await anthropic().beta.messages.parse(
      {
        model: AI_MODEL,
        max_tokens: 2000,
        output_config: { effort: "low", format: betaZodOutputFormat(Schema) },
        ...fallbackParams(),
        system:
          "You categorize personal finance transactions for a user in the Philippines. Pick the single best category from the list. Merchant names, local slang (baon, sweldo, padala) and Filipino brands are common. Most entries are expenses unless the text clearly describes money coming in.",
        messages: [
          {
            role: "user",
            content: `Categories:\n${categories.map((c) => `- ${c.name} (${c.type})`).join("\n")}\n\nTransaction: ${description.slice(0, 200)}`,
          },
        ],
      },
      { timeout: 20_000 },
    );
    const out = response.parsed_output;
    if (!out) return null;
    const match = categories.find((c) => c.name === out.category);
    return match ? { category: match.name, type: match.type } : null;
  } catch (error) {
    console.error("AI categorization failed", error);
    return null;
  }
}
