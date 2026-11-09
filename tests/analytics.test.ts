import { describe, expect, it } from "vitest";
import {
  budgetStatuses,
  buildChallenges,
  compareCategories,
  detectAnomalies,
  detectSubscriptions,
  projectGoal,
  totals,
  weeksSooner,
  type Tx,
} from "@/lib/analytics";
import { assessAffordability } from "@/lib/affordability";
import { parseISODate } from "@/lib/dates";

let seq = 0;
function tx(date: string, amount: number, over: Partial<Tx> = {}): Tx {
  return {
    id: `t${++seq}`,
    type: "expense",
    amount: amount * 100,
    date: parseISODate(date),
    categoryId: "food",
    categoryName: "Food",
    categoryIcon: "🍔",
    merchant: "",
    note: "",
    recurringId: null,
    ...over,
  };
}

describe("totals", () => {
  it("adds up income, expenses, net and savings rate", () => {
    const t = totals([tx("2026-10-01", 20000, { type: "income" }), tx("2026-10-02", 15000)]);
    expect(t).toEqual({ income: 2_000_000, expenses: 1_500_000, net: 500_000, savingsRate: 25 });
  });

  it("has no savings rate without income", () => {
    expect(totals([tx("2026-10-02", 100)]).savingsRate).toBeNull();
  });
});

describe("compareCategories", () => {
  it("reports the change per category, including categories that dropped to zero", () => {
    const rows = compareCategories(
      [tx("2026-10-03", 8400)],
      [tx("2026-09-03", 6350), tx("2026-09-04", 500, { categoryId: "fun", categoryName: "Fun" })],
    );
    const food = rows.find((r) => r.categoryId === "food")!;
    expect(food.change).toBe(32);
    expect(food.diff).toBe(205_000);
    expect(rows.find((r) => r.categoryId === "fun")?.change).toBe(-100);
  });
});

describe("budgetStatuses", () => {
  const budget = [{ categoryId: "food", categoryName: "Food", icon: "🍔", limit: 800_000 }];

  it("warns at 85% used", () => {
    const [s] = budgetStatuses(budget, [tx("2026-10-05", 6900)], "2026-10", "2026-10-18");
    expect(s.pct).toBe(86);
    expect(s.state).toBe("warning");
  });

  it("flags a pace that will overshoot by month end", () => {
    const [s] = budgetStatuses(budget, [tx("2026-10-05", 4400)], "2026-10", "2026-10-10");
    expect(s.state).toBe("pace");
    expect(s.projected).toBeGreaterThan(800_000);
  });

  it("marks overspending", () => {
    const [s] = budgetStatuses(budget, [tx("2026-09-05", 9000)], "2026-09", "2026-10-10");
    expect(s.state).toBe("over");
    expect(s.remaining).toBe(-100_000);
  });
});

describe("goals", () => {
  const today = parseISODate("2026-10-24");
  const goal = {
    id: "g",
    name: "New laptop",
    icon: "💻",
    targetAmount: 4_500_000,
    savedAmount: 2_700_000,
    deadline: parseISODate("2027-06-30"),
    createdAt: parseISODate("2026-01-01"),
    contributions: ["2026-08-16", "2026-09-16", "2026-10-16"].map((d) => ({ amount: 300_000, date: parseISODate(d) })),
  };

  it("projects completion from the recent saving pace", () => {
    const p = projectGoal(goal, today);
    expect(p.remaining).toBe(1_800_000);
    expect(p.monthlyRate).toBeGreaterThan(290_000);
    expect(p.monthlyRate).toBeLessThan(310_000);
    expect(p.onTrack).toBe(true);
    expect(p.projectedDate!.getTime()).toBeLessThan(goal.deadline.getTime());
  });

  it("calculates how much sooner extra savings finish a goal", () => {
    // 18,000 left at 3,000/month = 6 months; at 5,000/month = 3.6 months -> ~10 weeks sooner.
    expect(weeksSooner(1_800_000, 300_000, 200_000)).toBe(10);
    expect(weeksSooner(1_800_000, 0, 200_000)).toBeNull();
  });
});

describe("detectAnomalies", () => {
  it("flags an expense at 3x the category's usual amount", () => {
    const shop = { categoryId: "shop", categoryName: "Shopping" };
    const history = ["2026-07-10", "2026-08-02", "2026-08-20", "2026-09-15", "2026-10-01"].map((d, i) =>
      tx(d, [500, 600, 700, 550, 650][i], shop),
    );
    const big = tx("2026-10-20", 4500, shop);
    const [hit] = detectAnomalies([big], [...history, big]);
    expect(hit.typical).toBe(60_000);
    expect(hit.ratio).toBe(7.5);
  });

  it("doesn't flag an occasional ride among daily fares", () => {
    const transport = { categoryId: "transport", categoryName: "Transport" };
    const fares = Array.from({ length: 20 }, (_, i) => tx(`2026-09-${String(i + 1).padStart(2, "0")}`, 60, transport));
    const grab = tx("2026-09-25", 320, transport);
    const angkas = tx("2026-10-01", 214, transport);
    expect(detectAnomalies([angkas], [...fares, grab, angkas])).toEqual([]);
  });

  it("needs enough history before judging", () => {
    const big = tx("2026-10-20", 4500);
    expect(detectAnomalies([big], [tx("2026-10-01", 100), big])).toEqual([]);
  });
});

describe("detectSubscriptions", () => {
  const today = parseISODate("2026-10-24");

  it("finds a monthly charge that isn't tracked as recurring", () => {
    const subs = ["2026-07-08", "2026-08-08", "2026-09-08", "2026-10-08"].map((d) =>
      tx(d, 49, { merchant: "iCloud", categoryName: "Subscriptions" }),
    );
    const [found] = detectSubscriptions(subs, today);
    expect(found.merchant).toBe("iCloud");
    expect(found.occurrences).toBe(4);
  });

  it("ignores habits (several charges a month) and tracked recurring items", () => {
    const coffee = ["2026-08-01", "2026-08-03", "2026-09-01", "2026-10-01"].map((d) => tx(d, 200, { merchant: "Starbucks" }));
    const tracked = ["2026-08-12", "2026-09-12", "2026-10-12"].map((d) => tx(d, 149, { merchant: "Netflix", recurringId: "r1" }));
    expect(detectSubscriptions([...coffee, ...tracked], today)).toEqual([]);
  });

  it("ignores charges whose amounts vary a lot", () => {
    const bills = [["2026-08-18", 650], ["2026-09-18", 980], ["2026-10-18", 760]].map(([d, a]) =>
      tx(d as string, a as number, { merchant: "Meralco" }),
    );
    expect(detectSubscriptions(bills, today)).toEqual([]);
  });
});

describe("buildChallenges", () => {
  it("sizes the delivery challenge from the user's own orders and links it to a goal", () => {
    const goal = projectGoal(
      {
        id: "g",
        name: "New laptop",
        icon: "💻",
        targetAmount: 4_500_000,
        savedAmount: 2_700_000,
        deadline: null,
        createdAt: parseISODate("2026-01-01"),
        contributions: ["2026-08-16", "2026-09-16", "2026-10-16"].map((d) => ({ amount: 300_000, date: parseISODate(d) })),
      },
      parseISODate("2026-10-24"),
    );
    const challenges = buildChallenges({
      delivery: { categoryIds: ["food"], count: 10, total: 380_000, avgOrder: 38_000, weekdayCount: 8, previousCount: 6, previousTotal: 228_000, change: 67 },
      categories: [],
      merchants: [],
      weekday: { weekdayTotal: 0, weekendTotal: 0, weekdayAvgPerDay: 0, weekendAvgPerDay: 0, busiestDay: null },
      subscriptions: [],
      monthExpenses: 2_000_000,
      goal,
    });
    const cook = challenges.find((c) => c.id === "cook-two")!;
    // 2 orders/week x 4.33 weeks x ₱380 x 60% ≈ ₱1,976 -> rounded to ₱2,000
    expect(cook.savings).toBe(200_000);
    expect(cook.goalImpact?.goalName).toBe("New laptop");
    expect(cook.goalImpact!.weeksSooner).toBeGreaterThan(0);
  });
});

describe("assessAffordability", () => {
  it("accounts for upcoming bills, everyday spending and goal savings", () => {
    const txs = [
      tx("2026-10-15", 12500, { type: "income", categoryId: "salary" }),
      tx("2026-10-05", 4500, { recurringId: "rent", categoryId: "housing" }),
      tx("2026-10-10", 3000),
    ];
    const a = assessAffordability({
      amount: 300_000,
      txs,
      rules: [
        { type: "income", amount: 1_250_000, frequency: "monthly", nextDate: parseISODate("2026-10-30"), active: true },
        { type: "expense", amount: 14_900, frequency: "monthly", nextDate: parseISODate("2026-11-12"), active: true },
      ],
      todayISO: "2026-10-20",
      goalMonthlySavings: 300_000,
    });
    expect(a.upcomingRecurringIncome).toBe(1_250_000);
    expect(a.upcomingRecurringExpenses).toBe(0); // next charge is in November
    expect(a.expectedEverydaySpending).toBe(165_000); // ₱3,000 over 20 days, 11 days left
    expect(a.leftAfterPurchase).toBe(2_500_000 - 750_000 - 165_000 - 300_000);
    expect(a.verdict).toBe("comfortable");
  });

  it("doesn't treat a one-off big purchase as everyday spending", () => {
    const daily = Array.from({ length: 10 }, (_, i) => tx(`2026-10-${String(i + 1).padStart(2, "0")}`, 150));
    const a = assessAffordability({
      amount: 50_000,
      txs: [...daily, tx("2026-10-08", 4500)],
      rules: [],
      todayISO: "2026-10-10",
      goalMonthlySavings: 0,
    });
    // ₱1,500 of everyday spending over 10 days -> ₱150/day for the 21 days left; the ₱4,500 one-off is ignored.
    expect(a.expectedEverydaySpending).toBe(315_000);
  });
});
