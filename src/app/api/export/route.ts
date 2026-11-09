import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isMonthKey, monthRange, toISODate } from "@/lib/dates";
import { toMajor } from "@/lib/money";

function csvCell(value: string | number): string {
  const s = String(value);
  // Quote when needed, and neutralize spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) && typeof value === "string" ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** CSV export of transactions: all of them, or one month with ?month=YYYY-MM. */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Please log in.", { status: 401 });

  const month = new URL(request.url).searchParams.get("month");
  const range = month && isMonthKey(month) ? monthRange(month) : null;
  const rows = await db.transaction.findMany({
    where: { userId: user.id, ...(range ? { date: { gte: range.start, lt: range.end } } : {}) },
    include: { category: { select: { name: true } } },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
  });

  const lines = [["date", "type", "category", "merchant", "note", "amount", "currency", "recurring"].join(",")];
  for (const r of rows) {
    lines.push(
      [
        toISODate(r.date),
        r.type,
        r.category.name,
        r.merchant,
        r.note,
        toMajor(r.type === "expense" ? -r.amount : r.amount).toFixed(2),
        user.currency,
        r.recurringId ? "yes" : "no",
      ]
        .map(csvCell)
        .join(","),
    );
  }

  const filename = `moneywise-${range ? month : "all"}-transactions.csv`;
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
