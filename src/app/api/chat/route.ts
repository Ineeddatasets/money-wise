import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { aiEnabled, describeAIError } from "@/lib/ai/client";
import { runCoachChat } from "@/lib/ai/chat";
import { runBasicCoach } from "@/lib/basic-coach";
import { processDueRecurring } from "@/lib/recurring";
import { rateLimit } from "@/lib/rate-limit";

const BodySchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(4000) }))
    .min(1)
    .max(40),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });

  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid message." }, { status: 400 });

  const limit = rateLimit(`chat:${user.id}`, 30, 10 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: `You're chatting fast! Try again in ${Math.ceil(limit.retryAfterMs / 60000)} min.` },
      { status: 429 },
    );
  }

  // Keep the recent conversation, starting on a user turn.
  let history = parsed.data.messages.slice(-12);
  while (history.length && history[0].role !== "user") history = history.slice(1);
  const question = history.at(-1);
  if (!question || question.role !== "user") return NextResponse.json({ error: "Send a question." }, { status: 400 });

  await processDueRecurring(user);

  // Free mode: answer from the user's data with the built-in rules, no AI needed.
  if (!aiEnabled()) return NextResponse.json({ ...(await runBasicCoach(user, question.content)), mode: "basic" });

  try {
    return NextResponse.json({ ...(await runCoachChat(user, history)), mode: "ai" });
  } catch (error) {
    // If the AI is unavailable (no credit left, network, outage), still answer.
    console.error("Coach chat failed; answering in free mode", error);
    return NextResponse.json({
      ...(await runBasicCoach(user, question.content)),
      mode: "basic",
      notice: `${describeAIError(error)} Here's a basic answer instead.`,
    });
  }
}
