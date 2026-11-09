// Money helpers. All amounts are stored as integer minor units (e.g. centavos).

export const CURRENCIES = [
  { code: "PHP", label: "Philippine peso (₱)", locale: "en-PH" },
  { code: "USD", label: "US dollar ($)", locale: "en-US" },
  { code: "EUR", label: "Euro (€)", locale: "en-IE" },
  { code: "GBP", label: "British pound (£)", locale: "en-GB" },
  { code: "SGD", label: "Singapore dollar (S$)", locale: "en-SG" },
  { code: "AUD", label: "Australian dollar (A$)", locale: "en-AU" },
  { code: "JPY", label: "Japanese yen (¥)", locale: "ja-JP" },
  { code: "MYR", label: "Malaysian ringgit (RM)", locale: "ms-MY" },
  { code: "IDR", label: "Indonesian rupiah (Rp)", locale: "id-ID" },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];

export function isCurrency(code: string): code is CurrencyCode {
  return CURRENCIES.some((c) => c.code === code);
}

function localeFor(currency: string): string {
  return CURRENCIES.find((c) => c.code === currency)?.locale ?? "en-US";
}

export function toMinor(major: number): number {
  return Math.round(major * 100);
}

export function toMajor(minor: number): number {
  return minor / 100;
}

/** Formats minor units as currency. Whole amounts drop the decimals: ₱8,400 rather than ₱8,400.00. */
export function formatMoney(
  minor: number,
  currency: string = "PHP",
  opts: { signed?: boolean; compact?: boolean } = {},
): string {
  const major = toMajor(minor);
  const whole = Number.isInteger(major) || currency === "JPY";
  const fmt = new Intl.NumberFormat(localeFor(currency), {
    style: "currency",
    currency,
    notation: opts.compact ? "compact" : "standard",
    minimumFractionDigits: opts.compact || whole ? 0 : 2,
    maximumFractionDigits: opts.compact ? 1 : whole ? 0 : 2,
    signDisplay: opts.signed ? "exceptZero" : "auto",
  });
  return fmt.format(major);
}

/**
 * Parses a user-typed amount into minor units.
 * Accepts "189", "1,250.50", "₱189", "1.2k", "PHP 300". Returns null if no amount is found.
 */
export function parseAmount(input: string): number | null {
  const match = input.replace(/\s/g, "").match(/(\d[\d,]*(?:\.\d+)?)(k)?/i);
  if (!match) return null;
  const n = Number(match[1].replace(/,/g, ""));
  if (!Number.isFinite(n)) return null;
  const major = match[2] ? n * 1000 : n;
  const minor = toMinor(major);
  return minor > 0 ? minor : null;
}

/** Percentage change from `previous` to `current`, or null when there is no baseline. */
export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}
