// Seeds a demo account with four months of realistic data for a fresh graduate in Manila.
// Run with `npm run db:seed`. Re-running replaces the demo account.
//
// Demo login: demo@moneywise.test / moneywise-demo

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEFAULT_CATEGORIES } from "../src/lib/categories";
import { parseQuickEntry } from "../src/lib/categorize";
import { addDays, addMonths, addMonthsToDate, daysInMonth, isWeekend, monthRange, parseISODate, todayISO, toISODate } from "../src/lib/dates";

const DEMO_EMAIL = "demo@moneywise.test";
const DEMO_PASSWORD = "moneywise-demo";
const TIMEZONE = "Asia/Manila";

const db = new PrismaClient();

// Deterministic randomness so every seed looks the same.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261024);
const chance = (p: number) => rand() < p;
const between = (min: number, max: number) => Math.round(min + rand() * (max - min));
const pick = <T,>(items: T[]) => items[Math.floor(rand() * items.length)];
const peso = (major: number) => Math.round(major * 100);

type Draft = { date: Date; category: string; type: "income" | "expense"; amount: number; text: string; rule?: string };

async function main() {
  // The demo password is public (it's in the README), so never create this account on the live site.
  if (process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production") {
    if (process.env.ALLOW_DEMO_SEED !== "1") {
      console.error("Refusing to seed the demo account in production. Set ALLOW_DEMO_SEED=1 if you really mean it.");
      process.exit(1);
    }
  }
  await db.user.deleteMany({ where: { email: DEMO_EMAIL } });

  const user = await db.user.create({
    data: {
      name: "Alex Reyes",
      email: DEMO_EMAIL,
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
      currency: "PHP",
      timezone: TIMEZONE,
      categories: { create: DEFAULT_CATEGORIES },
    },
    include: { categories: true },
  });
  const cat = (name: string) => {
    const c = user.categories.find((x) => x.name === name);
    if (!c) throw new Error(`Missing category ${name}`);
    return c.id;
  };

  const todayIso = todayISO(TIMEZONE);
  const today = parseISODate(todayIso);
  const currentMonth = todayIso.slice(0, 7);
  const firstMonth = addMonths(currentMonth, -3);
  const start = monthRange(firstMonth).start;
  const monthIndex = (m: string) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7));
  const monthsSinceStart = (m: string) => monthIndex(m) - monthIndex(firstMonth);

  // Recurring rules: fixed monthly items. History for them is generated below.
  const ruleDefs = [
    { key: "salary-15", note: "Salary", category: "Salary", type: "income" as const, amount: peso(12500), day: 15 },
    { key: "salary-30", note: "Salary", category: "Salary", type: "income" as const, amount: peso(12500), day: 30 },
    { key: "rent", note: "Bedspace rent", category: "Housing", type: "expense" as const, amount: peso(4500), day: 5 },
    { key: "globe", note: "Globe postpaid", category: "Bills & Utilities", type: "expense" as const, amount: peso(599), day: 10 },
    { key: "netflix", note: "Netflix", category: "Subscriptions", type: "expense" as const, amount: peso(149), day: 12 },
    { key: "spotify", note: "Spotify", category: "Subscriptions", type: "expense" as const, amount: peso(149), day: 20 },
  ];

  const drafts: Draft[] = [];
  const ruleIds = new Map<string, string>();

  for (const r of ruleDefs) {
    // First occurrence on or after the start date; walk forward to find history + next date.
    let d = parseISODate(`${firstMonth}-${String(Math.min(r.day, daysInMonth(firstMonth))).padStart(2, "0")}`);
    const created = await db.recurringRule.create({
      data: {
        userId: user.id,
        categoryId: cat(r.category),
        type: r.type,
        amount: r.amount,
        note: r.note,
        frequency: "monthly",
        nextDate: d, // updated below
      },
    });
    ruleIds.set(r.key, created.id);
    while (d <= today) {
      drafts.push({ date: d, category: r.category, type: r.type, amount: r.amount, text: r.note, rule: r.key });
      const next = addMonthsToDate(d, 1);
      // Keep day 30 on day 30 where the month allows it (avoid clamping drift after February).
      const m = toISODate(next).slice(0, 7);
      d = parseISODate(`${m}-${String(Math.min(r.day, daysInMonth(m))).padStart(2, "0")}`);
    }
    await db.recurringRule.update({ where: { id: created.id }, data: { nextDate: d } });
  }

  // Day-by-day everyday spending.
  for (let d = start; d <= today; d = addDays(d, 1)) {
    const month = toISODate(d).slice(0, 7);
    const isCurrent = month === currentMonth;
    const day = d.getUTCDate();
    const weekend = isWeekend(d);
    const add = (category: string, major: number, text: string, type: "income" | "expense" = "expense") =>
      drafts.push({ date: d, category, type, amount: peso(major), text });

    if (!weekend) {
      add("Transport", pick([52, 60, 64, 70]), pick(["MRT", "jeep", "MRT", "bus"]));
      if (chance(0.7)) add("Food", between(110, 190), pick(["Jollibee", "McDo", "Chowking", "Mang Inasal", "carinderia lunch"]));
      // Food delivery on weekday nights: noticeably more often this month.
      if (chance(isCurrent ? 0.36 : 0.2)) add("Food", between(320, 460), pick(["GrabFood", "foodpanda"]));
    } else {
      if (chance(0.2)) add("Food", between(380, 520), pick(["GrabFood", "foodpanda"]));
      if (chance(0.3)) add("Food", between(250, 520), pick(["Samgyup with friends", "Shakey's", "Army Navy"]));
      if (d.getUTCDay() === 6 && chance(0.85)) add("Groceries", between(650, 1200), pick(["Puregold", "SaveMore"]));
    }
    if (chance(0.22)) add("Food", between(175, 225), "Starbucks");
    if (chance(0.25)) add("Food", between(50, 110), "7-Eleven");
    if (chance(0.07)) add("Transport", between(140, 320), pick(["Grab", "Angkas"]));
    if (chance(0.045)) add("Shopping", between(350, 900), pick(["Shopee", "Lazada"]));
    if (chance(0.03)) add("Entertainment", between(300, 420), pick(["movie", "karaoke", "Steam"]));
    // The electric bill varies too much month to month to look like a subscription.
    if (day === 18) add("Bills & Utilities", [650, 820, 980, 760][monthsSinceStart(month)] ?? 800, "Meralco share");
    if (day === 8) add("Subscriptions", 49, "iCloud"); // not set up as recurring: the subscription detector should find it
    if (day === 22) add("Personal Care", between(250, 420), "Watsons");
    if (day === 3 && chance(0.6)) add("Personal Care", 150, "haircut");
    if (chance(0.02)) add("Health", between(150, 380), "Mercury Drug");
  }

  // One-offs that make the story interesting.
  const prev2 = addMonths(currentMonth, -2);
  drafts.push({ date: parseISODate(`${prev2}-21`), category: "Freelance", type: "income", amount: peso(3000), text: "Freelance logo client" });
  drafts.push({ date: parseISODate(`${addMonths(currentMonth, -1)}-09`), category: "Gifts & Donations", type: "expense", amount: peso(800), text: "Birthday gift for Mia" });
  drafts.push({ date: parseISODate(`${addMonths(currentMonth, -1)}-25`), category: "Education", type: "expense", amount: peso(499), text: "Udemy course" });
  const bigBuyDay = Math.max(1, Math.min(today.getUTCDate() - 3, 20));
  drafts.push({
    date: parseISODate(`${currentMonth}-${String(bigBuyDay).padStart(2, "0")}`),
    category: "Shopping",
    type: "expense",
    amount: peso(4500),
    text: "Lazada headphones",
  });

  await db.transaction.createMany({
    data: drafts
      .filter((t) => t.date <= today)
      .map((t) => {
        const entry = parseQuickEntry(t.text);
        return {
          userId: user.id,
          categoryId: cat(t.category),
          type: t.type,
          amount: t.amount,
          date: t.date,
          note: t.text,
          merchant: entry.merchant,
          recurringId: t.rule ? ruleIds.get(t.rule) : null,
        };
      }),
  });

  // Budgets for last month and this month.
  const budgets = { Food: 8000, Groceries: 3500, Transport: 2500, Shopping: 2000, Entertainment: 1000, "Personal Care": 800 };
  for (const month of [addMonths(currentMonth, -1), currentMonth]) {
    await db.budget.createMany({
      data: Object.entries(budgets).map(([name, limit]) => ({ userId: user.id, categoryId: cat(name), month, limitAmount: peso(limit) })),
    });
  }

  // Goals with a history of contributions.
  const goalStart = parseISODate(`${firstMonth}-01`);
  const contributionDates: Date[] = [];
  for (let m = firstMonth; m <= currentMonth; m = addMonths(m, 1)) {
    const d = parseISODate(`${m}-16`);
    if (d <= today) contributionDates.push(d);
  }
  await db.goal.create({
    data: {
      userId: user.id,
      name: "New laptop",
      icon: "💻",
      targetAmount: peso(45000),
      savedAmount: peso(15000 + 3000 * contributionDates.length),
      deadline: parseISODate(`${Number(currentMonth.slice(0, 4)) + 1}-06-30`),
      createdAt: goalStart,
      contributions: { create: contributionDates.map((date) => ({ amount: peso(3000), date })) },
    },
  });
  await db.goal.create({
    data: {
      userId: user.id,
      name: "Emergency fund",
      icon: "🛟",
      targetAmount: peso(20000),
      savedAmount: peso(2000 + 1000 * contributionDates.length),
      createdAt: goalStart,
      contributions: { create: contributionDates.map((date) => ({ amount: peso(1000), date: addDays(date, 1) })) },
    },
  });

  const count = await db.transaction.count({ where: { userId: user.id } });
  console.log(`Seeded ${DEMO_EMAIL} with ${count} transactions from ${toISODate(start)} to ${todayIso}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
