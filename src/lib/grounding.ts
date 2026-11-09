// Numeric grounding check: every figure the AI writes should trace back to the facts
// we gave it. Anything that doesn't is surfaced to the user instead of silently trusted.

/** All numbers in a JSON-like value, including numbers inside strings (dates, labels). */
export function collectNumbers(value: unknown, out: number[] = []): number[] {
  if (typeof value === "number" && Number.isFinite(value)) out.push(value, Math.abs(value));
  else if (typeof value === "string") for (const n of extractNumbers(value)) out.push(n.value);
  else if (Array.isArray(value)) for (const v of value) collectNumbers(v, out);
  else if (value && typeof value === "object") for (const v of Object.values(value)) collectNumbers(v, out);
  return out;
}

export function extractNumbers(text: string): { raw: string; value: number }[] {
  const out: { raw: string; value: number }[] = [];
  const re = /(\d[\d,]*(?:\.\d+)?)(\s?[kK]\b)?/g;
  for (const m of text.matchAll(re)) {
    const n = Number(m[1].replace(/,/g, ""));
    if (!Number.isFinite(n)) continue;
    out.push({ raw: m[0].trim(), value: m[2] ? n * 1000 : n });
  }
  return out;
}

function isRound(x: number): boolean {
  return (x >= 1000 && x % 100 === 0) || (x >= 100 && x % 50 === 0) || (x >= 20 && x % 5 === 0);
}

function grounded(x: number, allowed: number[]): boolean {
  return allowed.some((a) => {
    const diff = Math.abs(x - a);
    if (diff <= 0.5 || diff <= Math.abs(a) * 0.01) return true; // exact or rounded to the unit
    return isRound(x) && diff <= Math.abs(a) * 0.06; // "about ₱2,000" for 1,986
  });
}

export function checkGrounding(text: string, facts: unknown): { checked: number; unverified: string[] } {
  const allowed = collectNumbers(facts);
  const unverified = new Set<string>();
  let checked = 0;
  for (const n of extractNumbers(text)) {
    if (Number.isInteger(n.value) && n.value <= 12) continue; // small counts ("2 meals a week")
    checked++;
    if (!grounded(n.value, allowed)) unverified.add(n.raw);
  }
  return { checked, unverified: [...unverified] };
}
