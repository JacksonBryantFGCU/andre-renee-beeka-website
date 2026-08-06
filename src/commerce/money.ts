/**
 * Minor-unit money handling, shared by the server and by Client Components.
 *
 * Two rules this module exists to enforce:
 *
 * 1. **Amounts are integers in minor units** (cents), never floats. Adding
 *    `1.49 + 1.49 + 1.49` in JavaScript is how a running total ends up at
 *    `4.470000000000001`; adding `149 + 149 + 149` cannot drift.
 * 2. **A missing amount is not zero.** `formatMinorAmount` returns `null`
 *    rather than "$0.00" for an unconfigured price, so the UI shows "Price
 *    TBA" instead of appearing to give the track away.
 *
 * Pure and dependency-free — safe to import from a `"use client"` file.
 */

/** Minor-unit exponents for the currencies this project supports. */
const CURRENCY_EXPONENTS: Record<string, number> = { usd: 2 };

export function isSafeMinorAmount(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

/**
 * Sums minor-unit amounts, failing closed on anything that is not a safe
 * positive integer or whose total would leave the safe-integer range.
 * Returns `null` rather than a suspect number — a total that cannot be
 * trusted must not become a price.
 */
export function sumMinorAmounts(amounts: readonly number[]): number | null {
  let total = 0;
  for (const amount of amounts) {
    if (!isSafeMinorAmount(amount)) return null;
    total += amount;
    if (!Number.isSafeInteger(total)) return null;
  }
  return total;
}

/**
 * Formats a minor-unit amount for display, e.g. `(149, "usd")` → `"$1.49"`.
 *
 * Returns `null` when the amount or currency is missing or unusable, so
 * callers must decide what "no price" reads as. Division by the currency
 * exponent happens once, at the display boundary — arithmetic upstream of
 * this stays in integers.
 */
export function formatMinorAmount(
  amount: number | null | undefined,
  currency: string | null | undefined,
  locale = "en-US",
): string | null {
  if (!isSafeMinorAmount(amount)) return null;
  if (typeof currency !== "string") return null;

  const code = currency.toLowerCase();
  const exponent = CURRENCY_EXPONENTS[code];
  if (exponent === undefined) return null;

  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: code.toUpperCase(),
    }).format(amount / 10 ** exponent);
  } catch {
    return null;
  }
}
