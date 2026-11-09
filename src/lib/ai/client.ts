import "server-only";
import Anthropic from "@anthropic-ai/sdk";

export const AI_MODEL = process.env.MONEYWISE_AI_MODEL || "claude-opus-5-5";

/** The coach is on when Anthropic credentials are configured. */
export function aiEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

let client: Anthropic | null = null;

export function anthropic(): Anthropic {
  client ??= new Anthropic();
  return client;
}

// Models that accept the server-side refusal fallback. On a policy decline the API
// re-runs the request on a suitable fallback model instead of returning nothing.
const FALLBACK_MODELS = new Set(["claude-fable-5-1", "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5"]);

export function fallbackParams(): { betas?: string[]; fallbacks?: "default" } {
  return FALLBACK_MODELS.has(AI_MODEL) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : {};
}

/** A short, user-safe description of an API failure. */
export function describeAIError(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) return "The AI key was rejected. Check ANTHROPIC_API_KEY.";
  if (error instanceof Anthropic.RateLimitError) return "The AI service is busy right now. Try again in a minute.";
  if (error instanceof Anthropic.APIConnectionError) return "Couldn't reach the AI service. Check your connection.";
  if (error instanceof Anthropic.APIError) return `The AI service returned an error (${error.status ?? "unknown"}).`;
  return "Something went wrong talking to the AI coach.";
}
