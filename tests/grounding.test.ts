import { describe, expect, it } from "vitest";
import { checkGrounding } from "@/lib/grounding";

const facts = {
  currency: "PHP",
  totals: { expenses: 21450.5, income: 25000 },
  food_delivery: { spent: 3800, change_pct: 32, orders: 10 },
  challenges: [{ estimated_savings: 1976, goal_impact: { weeks_sooner: 10 } }],
  today: "2026-10-24",
};

describe("checkGrounding", () => {
  it("accepts figures that come from the facts, including friendly rounding", () => {
    const text =
      "You spent ₱21,450.50 this month, and food delivery is up 32%. Cooking 2 dinners a week saves about ₱2,000/month, 10 weeks sooner.";
    // ₱21,450.50, 32% and ₱2,000 are checked; "2 dinners" and "10 weeks" are small counts.
    expect(checkGrounding(text, facts)).toEqual({ checked: 3, unverified: [] });
  });

  it("flags figures the AI made up", () => {
    const result = checkGrounding("You could save ₱7,350 by skipping coffee, a 45% cut.", facts);
    expect(result.unverified).toEqual(["7,350", "45"]);
  });

  it("allows dates and small counts", () => {
    expect(checkGrounding("By October 24, 2026 you made 3 orders.", facts).unverified).toEqual([]);
  });
});
