"use client";

import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { formatMoney } from "@/lib/money";
import type { CumulativePoint, MonthBar } from "@/lib/facts";

const axisTick = { fill: "var(--muted)", fontSize: 12 };

function Legend({ items }: { items: { label: string; color: string; line?: boolean }[] }) {
  return (
    <ul className="mb-4 flex flex-wrap gap-4 text-xs text-ink-2">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span aria-hidden className={i.line ? "h-0.5 w-4 rounded-full" : "size-2.5 rounded-[3px]"} style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

function TooltipBox({ title, rows }: { title: string; rows: { label: string; value: string; color: string }[] }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2.5 text-xs shadow-pop">
      <p className="mb-1.5 font-medium text-ink">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center justify-between gap-5 text-ink-2">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-[3px]" style={{ background: r.color }} />
            {r.label}
          </span>
          <span className="tabular font-medium text-ink">{r.value}</span>
        </p>
      ))}
    </div>
  );
}

/** Income vs expenses for the last six months: two series, one shared axis. */
export function IncomeExpenseChart({ data, currency }: { data: MonthBar[]; currency: string }) {
  const rows = data.map((d) => ({ ...d, income: d.income / 100, expenses: d.expenses / 100 }));
  const money = (v: number) => formatMoney(Math.round(v * 100), currency);
  return (
    <div>
      <Legend
        items={[
          { label: "Income", color: "var(--series-1)" },
          { label: "Expenses", color: "var(--series-2)" },
        ]}
      />
      <div className="h-60">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} barGap={2} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--axis)" }} />
            <YAxis
              tick={axisTick}
              tickLine={false}
              axisLine={false}
              width={56}
              tickFormatter={(v: number) => formatMoney(Math.round(v * 100), currency, { compact: true })}
            />
            <Tooltip
              cursor={{ fill: "var(--surface-2)", radius: 8 }}
              content={({ active, payload, label }: TooltipContentProps) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={String(label)}
                    rows={[
                      { label: "Income", value: money(Number(payload[0]?.payload.income)), color: "var(--series-1)" },
                      { label: "Expenses", value: money(Number(payload[0]?.payload.expenses)), color: "var(--series-2)" },
                    ]}
                  />
                ) : null
              }
            />
            <Bar dataKey="income" name="Income" fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={18} />
            <Bar dataKey="expenses" name="Expenses" fill="var(--series-2)" radius={[4, 4, 0, 0]} maxBarSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3 text-xs text-muted">
        <summary className="cursor-pointer hover:text-ink-2">Show as table</summary>
        <table className="tabular mt-2 w-full text-left">
          <thead>
            <tr className="text-ink-2">
              <th className="py-1 font-medium">Month</th>
              <th className="py-1 text-right font-medium">Income</th>
              <th className="py-1 text-right font-medium">Expenses</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.month} className="border-t border-line">
                <td className="py-1">{r.label}</td>
                <td className="py-1 text-right">{money(r.income)}</td>
                <td className="py-1 text-right">{money(r.expenses)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

/** Running total of spending: this month (accent, with a soft area) against last month (gray context). */
export function CumulativeChart({
  data,
  currency,
  currentLabel,
  previousLabel,
  height = 240,
}: {
  data: CumulativePoint[];
  currency: string;
  currentLabel: string;
  previousLabel: string;
  height?: number;
}) {
  const rows = data.map((d) => ({
    day: d.day,
    current: d.current === null ? null : d.current / 100,
    previous: d.previous === null ? null : d.previous / 100,
  }));
  const money = (v: number | null) => (v === null ? "No data" : formatMoney(Math.round(v * 100), currency));
  return (
    <div>
      <Legend
        items={[
          { label: currentLabel, color: "var(--series-1)", line: true },
          { label: previousLabel, color: "var(--series-muted)", line: true },
        ]}
      />
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="mw-pace" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--series-1)" stopOpacity={0.22} />
                <stop offset="100%" stopColor="var(--series-1)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="day" tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--axis)" }} ticks={[1, 8, 15, 22, 29]} />
            <YAxis
              tick={axisTick}
              tickLine={false}
              axisLine={false}
              width={56}
              tickFormatter={(v: number) => formatMoney(Math.round(v * 100), currency, { compact: true })}
            />
            <Tooltip
              cursor={{ stroke: "var(--axis)", strokeWidth: 1 }}
              content={({ active, payload, label }: TooltipContentProps) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={`Day ${label}`}
                    rows={[
                      { label: currentLabel, value: money(payload[0]?.payload.current), color: "var(--series-1)" },
                      { label: previousLabel, value: money(payload[0]?.payload.previous), color: "var(--series-muted)" },
                    ]}
                  />
                ) : null
              }
            />
            <Line
              type="monotone"
              dataKey="previous"
              stroke="var(--series-muted)"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--surface)" }}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="current"
              stroke="var(--series-1)"
              strokeWidth={2}
              fill="url(#mw-pace)"
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--surface)" }}
              connectNulls={false}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
