import Link from "next/link";
import type { Metadata } from "next";
import { CircleCheck, Flag, Lightbulb, ShieldCheck, Sparkles, TriangleAlert } from "lucide-react";
import { db } from "@/lib/db";
import { parseReport } from "@/lib/insights";
import { aiEnabled } from "@/lib/ai/client";
import { monthLabel } from "@/lib/dates";
import { loadPageUser, pickMonth } from "@/lib/page";
import { Card, EmptyState, MonthSwitcher, PageHeader, cn } from "@/components/ui";
import { GenerateInsightButton } from "@/components/generate-insight";
import { AISetupNotice } from "@/components/ai-setup-notice";

export const metadata: Metadata = { title: "Insights" };

export default async function InsightsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { user, currentMonth } = await loadPageUser();
  const month = pickMonth((await searchParams).month, currentMonth);
  const [insight, history] = await Promise.all([
    db.insight.findUnique({ where: { userId_month: { userId: user.id, month } } }),
    db.insight.findMany({ where: { userId: user.id }, select: { month: true }, orderBy: { month: "desc" }, take: 12 }),
  ]);
  const report = insight ? parseReport(insight.report) : null;
  const facts = insight ? JSON.parse(insight.facts) : null;

  return (
    <div>
      <PageHeader
        title="Monthly insights"
        subtitle="Your coach's read on the month: what went well, what to watch, and what to try next."
        action={<MonthSwitcher month={month} path="/insights" currentMonth={currentMonth} />}
      />
      {!aiEnabled() && <AISetupNotice />}

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-9">
          {!report ? (
            <Card>
              <EmptyState icon={Lightbulb} title={`No report for ${monthLabel(month)} yet`}>
                <p>Money Wise crunches the numbers, then your coach explains them in plain language.</p>
                <div className="mt-5 flex justify-center">
                  <GenerateInsightButton month={month} />
                </div>
              </EmptyState>
            </Card>
          ) : (
            <>
              <Card className="rise p-6 sm:p-9">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 font-medium text-accent-text">
                    <Sparkles className="size-3.5" aria-hidden />
                    {insight!.source === "ai" ? "Written by your AI coach" : "Written by built-in rules"}
                  </span>
                  {report.grounding &&
                    (report.grounding.unverified.length === 0 ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-good-soft px-2.5 py-1 font-medium text-good-text">
                        <ShieldCheck className="size-3.5" aria-hidden /> All {report.grounding.checked} figures match your data
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-2.5 py-1 font-medium text-warning-text">
                        <TriangleAlert className="size-3.5" aria-hidden /> Couldn&apos;t verify: {report.grounding.unverified.join(", ")}
                      </span>
                    ))}
                  <span className="text-muted">
                    Updated {insight!.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: user.timezone })}
                  </span>
                </div>
                <h2 className="t-display mt-6 max-w-[24ch] text-ink">{report.headline}</h2>
                <p className="mt-4 max-w-[65ch] text-base leading-relaxed text-ink-2">{report.summary}</p>
                {report.note && <p className="mt-4 max-w-[65ch] rounded-xl bg-surface-2 px-4 py-3 text-sm text-ink-2">{report.note}</p>}

                <div className="mt-8 grid gap-8 border-t border-line pt-8 md:grid-cols-2">
                  <div>
                    <h3 className="t-heading text-ink">What went well</h3>
                    <ul className="mt-4 space-y-3">
                      {report.wins.map((w, i) => (
                        <li key={i} className="flex gap-3 text-[15px] leading-snug text-ink">
                          <CircleCheck className="mt-0.5 size-[18px] shrink-0 text-good-text" aria-hidden /> {w}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="t-heading text-ink">Watch out for</h3>
                    <ul className="mt-4 space-y-3">
                      {report.watchouts.map((w, i) => (
                        <li key={i} className="flex gap-3 text-[15px] leading-snug text-ink">
                          <TriangleAlert className="mt-0.5 size-[18px] shrink-0 text-warning-text" aria-hidden /> {w}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Card>

              <div className="grid gap-6 md:grid-cols-5">
                <Card className="reveal md:col-span-3">
                  <h3 className="t-heading text-ink">Your next steps</h3>
                  <ol className="mt-5 space-y-4">
                    {report.actions.map((a, i) => (
                      <li key={i} className="flex gap-4 text-[15px] leading-snug text-ink">
                        <span className="font-display text-2xl font-semibold leading-none tracking-tight text-accent">{i + 1}</span>
                        <span className="pt-0.5">{a}</span>
                      </li>
                    ))}
                  </ol>
                </Card>
                <section className="reveal flex flex-col rounded-[20px] bg-accent p-6 text-accent-ink shadow-pop md:col-span-2">
                  <p className="flex items-center gap-2 text-sm font-medium opacity-90">
                    <Flag className="size-4" aria-hidden /> This month&apos;s challenge
                  </p>
                  <p className="t-title mt-4">{report.challenge.title}</p>
                  <p className="mt-3 text-sm leading-relaxed opacity-90">{report.challenge.description}</p>
                </section>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <GenerateInsightButton month={month} label="Refresh report" variant="secondary" />
              </div>

              <details className="group rounded-[20px] border border-line bg-surface p-5 text-sm shadow-card sm:p-6">
                <summary className="cursor-pointer list-none font-medium text-ink">
                  <span className="inline-flex items-center gap-2">
                    The numbers behind this report
                    <span className="text-muted transition-transform group-open:rotate-90">&rsaquo;</span>
                  </span>
                </summary>
                <p className="mt-3 max-w-[65ch] text-ink-2">
                  Money Wise calculates every figure with plain database queries and code. The writer only sees this summary and may not use
                  any other number.
                </p>
                <pre className="mt-4 max-h-96 overflow-auto rounded-xl bg-surface-2 p-4 text-xs text-ink-2">{JSON.stringify(facts, null, 2)}</pre>
              </details>
            </>
          )}
        </div>

        <Card className="lg:sticky lg:top-10 lg:col-span-3">
          <h2 className="t-heading text-ink">Past reports</h2>
          {history.length === 0 ? (
            <p className="mt-3 text-sm text-muted">None yet.</p>
          ) : (
            <ul className="mt-3 space-y-0.5">
              {history.map((h) => (
                <li key={h.month}>
                  <Link
                    href={`/insights?month=${h.month}`}
                    className={cn(
                      "block rounded-xl px-3 py-2 text-sm transition-colors hover:bg-surface-2",
                      h.month === month ? "bg-surface-2 font-medium text-ink" : "text-ink-2",
                    )}
                  >
                    {monthLabel(h.month)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
