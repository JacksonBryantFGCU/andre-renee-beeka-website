import { describe, expect, it } from "vitest";
import { formatMinorAmount, isSafeMinorAmount, sumMinorAmounts } from "../money";

describe("isSafeMinorAmount", () => {
  it.each([
    [149, true],
    [1, true],
    [0, false],
    [-149, false],
    [1.5, false],
    [Number.NaN, false],
    [Number.POSITIVE_INFINITY, false],
    [Number.MAX_SAFE_INTEGER + 2, false],
  ])("%s -> %s", (value, expected) => {
    expect(isSafeMinorAmount(value)).toBe(expected);
  });

  it("rejects nullish", () => {
    expect(isSafeMinorAmount(null)).toBe(false);
    expect(isSafeMinorAmount(undefined)).toBe(false);
  });
});

describe("sumMinorAmounts", () => {
  it("adds integers exactly, where float arithmetic would drift", () => {
    expect(sumMinorAmounts([149, 149, 149])).toBe(447);
    // The drift this exists to avoid: the same three prices added as dollars.
    expect(1.1 + 2.2 + 1.17).not.toBe(4.47);
    expect(sumMinorAmounts([110, 220, 117])).toBe(447);
  });

  it("returns 0 for an empty list", () => {
    expect(sumMinorAmounts([])).toBe(0);
  });

  it("fails closed on an unusable member rather than treating it as zero", () => {
    expect(sumMinorAmounts([149, 0])).toBeNull();
    expect(sumMinorAmounts([149, -1])).toBeNull();
    expect(sumMinorAmounts([149, 1.5])).toBeNull();
  });

  it("fails closed when the total leaves the safe-integer range", () => {
    expect(sumMinorAmounts([Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER])).toBeNull();
  });
});

describe("formatMinorAmount", () => {
  it("formats USD minor units", () => {
    expect(formatMinorAmount(149, "usd")).toBe("$1.49");
    expect(formatMinorAmount(2200, "USD")).toBe("$22.00");
  });

  it("returns null rather than $0.00 for a missing amount", () => {
    expect(formatMinorAmount(undefined, "usd")).toBeNull();
    expect(formatMinorAmount(null, "usd")).toBeNull();
    expect(formatMinorAmount(0, "usd")).toBeNull();
  });

  it("returns null for a missing or unsupported currency", () => {
    expect(formatMinorAmount(149, null)).toBeNull();
    expect(formatMinorAmount(149, "eur")).toBeNull();
  });
});
