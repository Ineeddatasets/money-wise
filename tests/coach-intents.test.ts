import { describe, expect, it } from "vitest";
import { findAmount, parsePeriod, parseQuestion } from "@/lib/coach-intents";

// 2026-10-24 is a Saturday.
const ctx = {
  today: "2026-10-24",
  categories: ["Food", "Groceries", "Transport", "Bills & Utilities", "Shopping", "Entertainment", "Gifts & Donations", "Salary", "Allowance", "Other"],
  goals: ["New laptop", "Emergency fund"],
};

describe("parseQuestion", () => {
  it("understands affordability questions, with amount and category", () => {
    expect(parseQuestion("Can I afford a ₱3,000 concert ticket this month?", ctx)).toEqual({
      kind: "afford",
      amount: 300_000,
      subject: { kind: "category", name: "Entertainment" },
    });
    expect(parseQuestion("can i afford it?", ctx)).toMatchObject({ kind: "afford", amount: null });
  });

  it("understands spending questions about a category and a month", () => {
    expect(parseQuestion("How much did I spend on transport in September?", ctx)).toEqual({
      kind: "spending",
      period: { start: "2026-09-01", end: "2026-09-30", label: "in September 2026" },
      subject: { kind: "category", name: "Transport" },
    });
  });

  it("reads 'last week' as the previous Monday to Sunday", () => {
    const q = parseQuestion("Where did my money go last week?", ctx);
    expect(q).toMatchObject({ kind: "spending", subject: null, period: { start: "2026-10-12", end: "2026-10-18" } });
  });

  it("matches places and food delivery", () => {
    expect(parseQuestion("how much did i spend on food delivery this week", ctx)).toMatchObject({
      kind: "spending",
      subject: { kind: "merchant", label: "food delivery" },
      period: { start: "2026-10-19", end: "2026-10-24" },
    });
    expect(parseQuestion("spent at starbucks in the last 7 days", ctx)).toMatchObject({
      subject: { kind: "merchant", names: ["Starbucks"] },
      period: { start: "2026-10-18", end: "2026-10-24" },
    });
  });

  it("finds a category from a near spelling", () => {
    expect(parseQuestion("how much on grocery shopping last month", ctx)).toMatchObject({
      subject: { kind: "category", name: "Groceries" },
      period: { start: "2026-09-01", end: "2026-09-30" },
    });
    expect(parseQuestion("how much did I spend on rent", ctx)).toMatchObject({ subject: null });
  });

  it("routes budgets, goals, comparisons, lists and summaries", () => {
    expect(parseQuestion("Which budget should I worry about?", ctx).kind).toBe("budgets");
    expect(parseQuestion("Am I on track for my laptop?", ctx)).toEqual({ kind: "goals", goalName: "New laptop" });
    expect(parseQuestion("Am I on track for my savings goal?", ctx)).toEqual({ kind: "goals", goalName: null });
    expect(parseQuestion("compare this month with last month", ctx).kind).toBe("compare");
    expect(parseQuestion("show me my biggest expenses last month", ctx)).toMatchObject({
      kind: "biggest",
      period: { start: "2026-09-01", end: "2026-09-30" },
    });
    expect(parseQuestion("How am I doing this month?", ctx).kind).toBe("summary");
    expect(parseQuestion("hello!", ctx).kind).toBe("help");
  });

  it("doesn't mistake 'smart' or 'may' for a category or month", () => {
    expect(parseQuestion("is it smart to spend this much?", ctx)).toMatchObject({ kind: "spending", subject: null });
    expect(parsePeriod("may I see what I spent", ctx.today).label).toBe("this month");
  });

  it("treats a future month name as last year's", () => {
    expect(parsePeriod("what did I spend in December", ctx.today)).toMatchObject({ start: "2025-12-01", end: "2025-12-31" });
  });
});

describe("findAmount", () => {
  it("prefers amounts with a currency sign and skips counts and years", () => {
    expect(findAmount("can I afford 2.5k shoes")).toBe(250_000);
    expect(findAmount("in the last 30 days can I afford ₱1,200")).toBe(120_000);
    expect(findAmount("can I afford a trip in 2027")).toBeNull();
  });
});
