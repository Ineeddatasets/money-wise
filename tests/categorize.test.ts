import { describe, expect, it } from "vitest";
import { matchRule, merchantKey, parseQuickEntry } from "@/lib/categorize";
import { formatMoney, parseAmount, pctChange } from "@/lib/money";

describe("parseQuickEntry", () => {
  it("reads 'Jollibee 189' as a Food expense", () => {
    const e = parseQuickEntry("Jollibee 189");
    expect(e.amount).toBe(18900);
    expect(e.merchant).toBe("Jollibee");
    expect(e.rule?.category).toBe("Food");
    expect(e.rule?.type).toBe("expense");
  });

  it("uses the last standalone number as the amount", () => {
    const e = parseQuickEntry("7-Eleven 85");
    expect(e.amount).toBe(8500);
    expect(e.merchant).toBe("7-Eleven");
  });

  it("understands decimals, commas, currency symbols and k", () => {
    expect(parseQuickEntry("grab to school 156.50").amount).toBe(15650);
    expect(parseQuickEntry("rent ₱4,500").amount).toBe(450000);
    expect(parseQuickEntry("allowance 5k").amount).toBe(500000);
  });

  it("detects income keywords", () => {
    const e = parseQuickEntry("sweldo 12500");
    expect(e.rule?.category).toBe("Salary");
    expect(e.rule?.type).toBe("income");
  });

  it("prefers the most specific keyword", () => {
    expect(matchRule("grabfood dinner")?.category).toBe("Food");
    expect(matchRule("grab to office")?.category).toBe("Transport");
  });

  it("returns no amount when there is none", () => {
    expect(parseQuickEntry("coffee").amount).toBeNull();
  });

  it("builds a merchant name from unknown text", () => {
    expect(parseQuickEntry("lunch at tropical hut 245").merchant).toBe("Lunch Tropical Hut");
    expect(merchantKey("Shakey's")).toBe(merchantKey("shakeys"));
  });
});

describe("money helpers", () => {
  it("parses user-typed amounts into centavos", () => {
    expect(parseAmount("1,250.50")).toBe(125050);
    expect(parseAmount("0")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
  });

  it("drops decimals for whole amounts", () => {
    expect(formatMoney(840000, "PHP")).toBe("₱8,400");
    expect(formatMoney(18950, "PHP")).toBe("₱189.50");
  });

  it("computes percentage change, or null without a baseline", () => {
    expect(pctChange(8400, 6350)).toBe(32);
    expect(pctChange(100, 0)).toBeNull();
  });
});
