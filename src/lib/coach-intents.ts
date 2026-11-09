// Understands the common coach questions without an AI: what is being asked,
// about which period, and about which category or place. Pure, so it's unit tested.

import { DELIVERY_MERCHANTS, matchRule } from "./categorize";
import { addDays, addMonths, daysInMonth, formatDate, monthLabel, parseISODate, toISODate } from "./dates";
import { parseAmount } from "./money";

/** Inclusive calendar dates plus a phrase for the reply ("last week (Oct 12-18)"). */
export type Period = { start: string; end: string; label: string };

export type Subject =
  | { kind: "category"; name: string }
  | { kind: "merchant"; names: string[]; label: string }
  | null;

export type Intent =
  | { kind: "afford"; amount: number | null; subject: Subject }
  | { kind: "goals"; goalName: string | null }
  | { kind: "budgets" }
  | { kind: "compare" }
  | { kind: "biggest"; period: Period; subject: Subject }
  | { kind: "spending"; period: Period; subject: Subject }
  | { kind: "summary" }
  | { kind: "help" };

const MONTH_PATTERNS: [RegExp, number][] = [
  [/\bjan(?:uary)?\b/, 1],
  [/\bfeb(?:ruary)?\b/, 2],
  [/\bmar(?:ch)?\b/, 3],
  [/\bapr(?:il)?\b/, 4],
  [/\b(?:in|during|for|of|since)\s+may\b|\bmay\s+\d{4}\b/, 5], // bare "may" is usually the verb
  [/\bjune?\b/, 6],
  [/\bjuly?\b/, 7],
  [/\baug(?:ust)?\b/, 8],
  [/\bsep(?:t(?:ember)?)?\b/, 9],
  [/\boct(?:ober)?\b/, 10],
  [/\bnov(?:ember)?\b/, 11],
  [/\bdec(?:ember)?\b/, 12],
];

/** The period a question is about. Defaults to this month so far. */
export function parsePeriod(text: string, todayISO: string): Period {
  const t = text.toLowerCase();
  const today = parseISODate(todayISO);
  const currentMonth = todayISO.slice(0, 7);
  const range = (s: Date, e: Date, label: string): Period => ({ start: toISODate(s), end: toISODate(e), label });
  const span = (s: Date, e: Date) =>
    s.getUTCMonth() === e.getUTCMonth() ? `${formatDate(s)}-${e.getUTCDate()}` : `${formatDate(s)}-${formatDate(e)}`;

  if (/\btoday\b/.test(t)) return range(today, today, "today");
  if (/\byesterday\b/.test(t)) {
    const y = addDays(today, -1);
    return range(y, y, "yesterday");
  }

  const monday = addDays(today, -((today.getUTCDay() + 6) % 7));
  if (/\blast week\b/.test(t)) {
    const s = addDays(monday, -7);
    const e = addDays(monday, -1);
    return range(s, e, `last week (${span(s, e)})`);
  }
  if (/\bthis week\b/.test(t)) return range(monday, today, `this week (${span(monday, today)})`);

  const days = t.match(/\b(?:last|past)\s+(\d{1,3})\s+days?\b/);
  if (days) {
    const n = Math.max(1, Math.min(365, Number(days[1])));
    return range(addDays(today, -(n - 1)), today, `in the last ${n} days`);
  }

  if (/\blast month\b/.test(t)) {
    const m = addMonths(currentMonth, -1);
    return range(parseISODate(`${m}-01`), parseISODate(`${m}-${daysInMonth(m)}`), `in ${monthLabel(m)}`);
  }
  if (/\bthis year\b/.test(t)) {
    const s = parseISODate(`${todayISO.slice(0, 4)}-01-01`);
    return range(s, today, `this year (since ${formatDate(s)})`);
  }

  for (const [re, monthNumber] of MONTH_PATTERNS) {
    if (!re.test(t)) continue;
    const yearMatch = t.match(/\b(20\d{2})\b/);
    let year = yearMatch ? Number(yearMatch[1]) : Number(todayISO.slice(0, 4));
    let m = `${year}-${String(monthNumber).padStart(2, "0")}`;
    if (!yearMatch && m > currentMonth) {
      year -= 1; // "December" asked in October means last December
      m = `${year}-${String(monthNumber).padStart(2, "0")}`;
    }
    if (m === currentMonth) return range(parseISODate(`${m}-01`), today, "this month");
    return range(parseISODate(`${m}-01`), parseISODate(`${m}-${daysInMonth(m)}`), `in ${monthLabel(m)}`);
  }

  return range(parseISODate(`${currentMonth}-01`), today, "this month");
}

// Words in category names too generic to match on, and keyword-rule words that
// usually mean something else inside a question ("is it smart to…").
const GENERIC_CATEGORY_WORDS = new Set(["other", "care", "received", "income", "donations"]);
const AMBIGUOUS_KEYWORDS = new Set(["smart", "load", "bar", "coco", "shell", "globe", "print", "bag", "bill", "gift", "rice"]);

/** The category or place a question is about, if any. */
export function findSubject(text: string, categories: string[]): Subject {
  const t = text.toLowerCase();
  if (/\bdeliver(?:y|ies)\b/.test(t)) return { kind: "merchant", names: DELIVERY_MERCHANTS, label: "food delivery" };

  for (const name of categories) {
    const words = name
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length >= 4 && !GENERIC_CATEGORY_WORDS.has(w));
    // Match on the start of the word so "grocery" finds Groceries and "transportation" finds Transport.
    const stems = words.map((w) => w.replace(/(ies|es|s)$/, ""));
    if (stems.some((s) => new RegExp(`\\b${s}`).test(t))) return { kind: "category", name };
  }

  const rule = matchRule(t);
  if (rule && !AMBIGUOUS_KEYWORDS.has(rule.keyword)) {
    if (rule.merchant) return { kind: "merchant", names: [rule.merchant], label: rule.merchant };
    const name = categories.find((c) => c.toLowerCase() === rule.category.toLowerCase());
    if (name) return { kind: "category", name };
  }
  return null;
}

/** The money amount in a question ("₱3,000", "2.5k", "1500 pesos"), ignoring counts like "7 days". */
export function findAmount(text: string): number | null {
  const re = /(₱|php|p)?\s?(\d[\d,]*(?:\.\d+)?)(\s?k\b)?(\s*(?:days?|weeks?|months?|years?|%|x\b|times))?/gi;
  let best: { value: number; currency: boolean } | null = null;
  for (const m of text.matchAll(re)) {
    if (m[4]) continue; // a count or a percentage, not money
    const raw = m[2].replace(/,/g, "");
    if (!m[1] && /^20\d{2}$/.test(raw)) continue; // a year
    const value = parseAmount(raw + (m[3] ? "k" : ""));
    if (!value) continue;
    const currency = Boolean(m[1]);
    if (!best || (currency && !best.currency) || (currency === best.currency && value > best.value)) best = { value, currency };
  }
  return best?.value ?? null;
}

export function parseQuestion(
  text: string,
  ctx: { today: string; categories: string[]; goals: string[] },
): Intent {
  const t = text.toLowerCase();

  if (/\b(afford|can i (buy|get|spend|pay for)|should i (buy|get|spend)|is it ok(ay)? to (buy|spend)|enough money)\b/.test(t)) {
    return { kind: "afford", amount: findAmount(text), subject: findSubject(t, ctx.categories) };
  }

  const goal = ctx.goals.find((g) =>
    g
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length >= 4 && !["fund", "goal", "save", "savings"].includes(w))
      .some((w) => new RegExp(`\\b${w}`).test(t)),
  );
  if (goal || /\b(goals?|on track|saving for|save for|savings)\b/.test(t)) return { kind: "goals", goalName: goal ?? null };

  if (/\b(budgets?|over ?spend\w*|over budget|worry|worried|limits?)\b/.test(t)) return { kind: "budgets" };
  if (/\b(compare|compared|comparison|versus|vs\.?)\b|\bthan last month\b/.test(t)) return { kind: "compare" };

  const period = parsePeriod(text, ctx.today);
  if (/\b(biggest|largest|most expensive|top (expenses|purchases)|list|show me)\b/.test(t)) {
    return { kind: "biggest", period, subject: findSubject(t, ctx.categories) };
  }
  if (/\b(spend|spent|spending|cost|costs|money go|where did|how much|paid|pay for|receive|received|earn|earned)\b/.test(t)) {
    return { kind: "spending", period, subject: findSubject(t, ctx.categories) };
  }
  if (/\b(how am i doing|how'?s my|how is my|summary|overview|how did i do|doing this month)\b/.test(t)) return { kind: "summary" };
  return { kind: "help" };
}
