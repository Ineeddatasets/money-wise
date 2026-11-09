// Rule-based smart categorization: turns "Jollibee 189" into { amount, merchant, category }.
// Runs instantly in the browser for the preview and on the server before any AI fallback.

import { parseAmount } from "./money";
import type { TxType } from "./categories";

type Rule = { keyword: string; category: string; type: TxType; merchant?: string };

function rules(category: string, type: TxType, entries: (string | [string, string])[]): Rule[] {
  return entries.map((e) =>
    typeof e === "string" ? { keyword: e, category, type } : { keyword: e[0], category, type, merchant: e[1] },
  );
}

const RULES: Rule[] = [
  ...rules("Food", "expense", [
    ["jollibee", "Jollibee"], ["mcdo", "McDonald's"], ["mcdonalds", "McDonald's"], ["mcdonald's", "McDonald's"],
    ["kfc", "KFC"], ["chowking", "Chowking"], ["greenwich", "Greenwich"], ["mang inasal", "Mang Inasal"],
    ["shakeys", "Shakey's"], ["shakey's", "Shakey's"], ["starbucks", "Starbucks"], ["dunkin", "Dunkin'"],
    ["tim hortons", "Tim Hortons"], ["chatime", "Chatime"], ["gong cha", "Gong Cha"], ["coco", "CoCo"],
    ["grabfood", "GrabFood"], ["grab food", "GrabFood"], ["foodpanda", "foodpanda"], ["food panda", "foodpanda"],
    ["7-eleven", "7-Eleven"], ["7eleven", "7-Eleven"], ["ministop", "Ministop"], ["family mart", "FamilyMart"],
    ["familymart", "FamilyMart"], ["lawson", "Lawson"], ["army navy", "Army Navy"], ["potato corner", "Potato Corner"],
    "milk tea", "milktea", "coffee", "cafe", "lunch", "dinner", "breakfast", "merienda", "snack", "snacks",
    "food", "restaurant", "samgyup", "ramen", "pizza", "burger", "siomai", "carinderia", "kape",
  ]),
  ...rules("Groceries", "expense", [
    ["puregold", "Puregold"], ["savemore", "SaveMore"], ["sm supermarket", "SM Supermarket"],
    ["robinsons supermarket", "Robinsons Supermarket"], ["landers", "Landers"], ["s&r", "S&R"],
    ["waltermart", "WalterMart"], ["alfamart", "Alfamart"], "grocery", "groceries", "palengke", "rice",
  ]),
  ...rules("Transport", "expense", [
    ["grab", "Grab"], ["angkas", "Angkas"], ["joyride", "JoyRide"], ["move it", "Move It"],
    ["petron", "Petron"], ["shell", "Shell"], ["caltex", "Caltex"], ["beep", "beep card"],
    "jeep", "jeepney", "tricycle", "trike", "bus", "mrt", "lrt", "taxi", "fare", "gas", "fuel", "toll",
    "parking", "p2p", "train", "commute",
  ]),
  ...rules("Housing", "expense", ["rent", "dorm", "boarding house", "bedspace", "apartment", "condo"]),
  ...rules("Bills & Utilities", "expense", [
    ["meralco", "Meralco"], ["maynilad", "Maynilad"], ["manila water", "Manila Water"], ["pldt", "PLDT"],
    ["converge", "Converge"], ["globe", "Globe"], ["smart", "Smart"], ["tnt", "TNT"], ["dito", "DITO"],
    "electric", "electricity", "water bill", "internet", "wifi", "load", "postpaid", "bill",
  ]),
  ...rules("Subscriptions", "expense", [
    ["netflix", "Netflix"], ["spotify", "Spotify"], ["youtube premium", "YouTube Premium"],
    ["disney+", "Disney+"], ["disney plus", "Disney+"], ["hbo", "HBO Max"], ["prime video", "Prime Video"],
    ["icloud", "iCloud"], ["google one", "Google One"], ["apple music", "Apple Music"], ["chatgpt", "ChatGPT"],
    ["claude", "Claude"], ["canva", "Canva"], ["viu", "Viu"], "subscription",
  ]),
  ...rules("Shopping", "expense", [
    ["shopee", "Shopee"], ["lazada", "Lazada"], ["zalora", "Zalora"], ["uniqlo", "Uniqlo"], ["h&m", "H&M"],
    ["temu", "Temu"], ["tiktok shop", "TikTok Shop"], ["sm store", "SM Store"], ["miniso", "Miniso"],
    "mall", "clothes", "shoes", "shirt", "bag", "gadget",
  ]),
  ...rules("Entertainment", "expense", [
    ["steam", "Steam"], ["playstation", "PlayStation"], ["mobile legends", "Mobile Legends"],
    ["genshin", "Genshin Impact"], "movie", "movies", "cinema", "concert", "ticket", "tickets", "karaoke",
    "games", "bar", "drinks", "gig", "bowling", "arcade",
  ]),
  ...rules("Health", "expense", [
    ["mercury drug", "Mercury Drug"], ["southstar", "Southstar Drug"], ["the generics pharmacy", "The Generics Pharmacy"],
    "pharmacy", "medicine", "doctor", "clinic", "hospital", "dental", "dentist", "checkup", "vitamins", "gym",
    "fitness",
  ]),
  ...rules("Education", "expense", [
    ["national bookstore", "National Book Store"], ["fully booked", "Fully Booked"], ["udemy", "Udemy"],
    ["coursera", "Coursera"], "tuition", "school", "books", "book", "notebook", "supplies", "printing", "print",
    "photocopy", "xerox", "course", "review center",
  ]),
  ...rules("Personal Care", "expense", [
    ["watsons", "Watsons"], "haircut", "salon", "barber", "skincare", "shampoo", "toiletries", "spa", "nails",
  ]),
  ...rules("Gifts & Donations", "expense", ["gift", "birthday", "donation", "church", "tithe", "pasalubong"]),
  ...rules("Allowance", "income", ["allowance", "baon", "padala"]),
  ...rules("Salary", "income", ["salary", "sweldo", "payroll", "paycheck", "payday", "13th month"]),
  ...rules("Freelance", "income", ["freelance", "commission", "client payment", "upwork", "fiverr", "onlinejobs"]),
  ...rules("Gifts Received", "income", ["ampao", "aguinaldo", "received gift", "gift from"]),
  ...rules("Other Income", "income", ["refund", "cashback", "interest", "bonus", "sold", "reimbursement"]),
];

/** Delivery apps, used by the analytics to spot food-delivery habits. */
export const DELIVERY_MERCHANTS = ["GrabFood", "foodpanda"];

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const COMPILED = RULES.map((r) => ({
  ...r,
  re: new RegExp(`(^|[^a-z0-9])${escapeRegex(r.keyword)}([^a-z0-9]|$)`),
}));

export type RuleMatch = { category: string; type: TxType; merchant?: string; keyword: string };

/** Finds the most specific (longest) keyword rule matching the text. */
export function matchRule(text: string): RuleMatch | null {
  const lower = text.toLowerCase();
  let best: (typeof COMPILED)[number] | null = null;
  for (const rule of COMPILED) {
    if (rule.re.test(lower) && (!best || rule.keyword.length > best.keyword.length)) best = rule;
  }
  return best ? { category: best.category, type: best.type, merchant: best.merchant, keyword: best.keyword } : null;
}

export type QuickEntry = {
  amount: number | null; // minor units
  description: string; // the text without the amount
  merchant: string;
  rule: RuleMatch | null;
};

const AMOUNT_TOKEN = /^(?:₱|php|p)?\d[\d,]*(?:\.\d+)?k?$/i;
const CURRENCY_TOKEN = /^(?:₱|php)$/i;

/** Parses a quick-add line such as "Jollibee 189", "grab to school 156.50" or "allowance 5k". */
export function parseQuickEntry(input: string): QuickEntry {
  const tokens = input.trim().split(/\s+/).filter(Boolean);
  // The amount is the last standalone number, so "7-Eleven 85" reads as 85, not 7.
  let amountIndex = -1;
  for (let i = tokens.length - 1; i >= 0; i--) {
    if (AMOUNT_TOKEN.test(tokens[i])) {
      amountIndex = i;
      break;
    }
  }
  const amount = amountIndex >= 0 ? parseAmount(tokens[amountIndex]) : null;
  const description = tokens.filter((t, i) => i !== amountIndex && !CURRENCY_TOKEN.test(t)).join(" ");
  const rule = matchRule(description);
  return { amount, description, merchant: rule?.merchant ?? toMerchantName(description), rule };
}

/** Best-effort merchant label from free text: "lunch at mang inasal" -> "Mang Inasal". */
export function toMerchantName(description: string): string {
  const cleaned = description
    .replace(/^(paid|pay|bought|buy|for|at|sa)\s+/i, "")
    .replace(/\s+(at|sa)\s+/i, " ")
    .trim()
    .slice(0, 40);
  return cleaned.replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Normalized key used to group transactions by merchant. */
export function merchantKey(merchant: string): string {
  return merchant.toLowerCase().replace(/[^a-z0-9]/g, "");
}
