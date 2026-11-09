import "server-only";
import { db } from "./db";
import type { CurrentUser } from "./auth";
import { buildMonthFacts, factsForAI } from "./facts";
import { templateReport, type StoredReport } from "./report";
import { checkGrounding } from "./grounding";
import { aiEnabled, describeAIError } from "./ai/client";
import { writeReportWithAI } from "./ai/insights";

/** Builds the month's facts, has the coach write them up, and stores the report. */
export async function generateInsight(user: CurrentUser, month: string): Promise<{ source: "ai" | "template" }> {
  const facts = factsForAI(await buildMonthFacts(user, month), user.name);

  let report: StoredReport;
  let source: "ai" | "template" = "template";
  if (aiEnabled()) {
    try {
      const r = await writeReportWithAI(facts);
      const text = [r.headline, r.summary, ...r.wins, ...r.watchouts, ...r.actions, r.challenge.title, r.challenge.description].join("\n");
      report = { ...r, grounding: checkGrounding(text, facts) };
      source = "ai";
    } catch (error) {
      console.error("AI insight failed", error);
      report = { ...templateReport(facts), note: `${describeAIError(error)} This report was written by the built-in rules instead.` };
    }
  } else {
    report = templateReport(facts);
  }

  await db.insight.upsert({
    where: { userId_month: { userId: user.id, month } },
    create: { userId: user.id, month, report: JSON.stringify(report), facts: JSON.stringify(facts), source },
    update: { report: JSON.stringify(report), facts: JSON.stringify(facts), source, createdAt: new Date() },
  });
  return { source };
}

export function parseReport(json: string): StoredReport | null {
  try {
    return JSON.parse(json) as StoredReport;
  } catch {
    return null;
  }
}
