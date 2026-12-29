import { describe, expect, it } from "vitest";
import { DESKTOP_ROWS, justifiedWidths, TABLET_ROWS, tileAspect } from "../justified-layout";

/** Re-derives rows from the shares: a row ends once its shares reach 1. */
function rowsOf(aspects: number[], options = DESKTOP_ROWS) {
  const rows: { shares: number[]; heights: number[] }[] = [];
  let current = { shares: [] as number[], heights: [] as number[] };
  justifiedWidths(aspects, options).forEach(({ share }, index) => {
    current.shares.push(share);
    current.heights.push(share / aspects[index]);
    if (current.shares.reduce((a, b) => a + b, 0) > 0.999) {
      rows.push(current);
      current = { shares: [], heights: [] };
    }
  });
  return { rows, leftover: current.shares.length };
}

const shapes = [0.8, 1.5, 0.5625, 1.7778, 1, 0.6667, 1.3333, 3, 0.5];

describe("justifiedWidths", () => {
  it.each([TABLET_ROWS, DESKTOP_ROWS])("fills every row for any number of mixed shapes", (options) => {
    for (let count = 3; count <= 40; count += 1) {
      const aspects = Array.from({ length: count }, (_, i) => shapes[(i * 7) % shapes.length]);
      const { rows, leftover } = rowsOf(aspects, options);

      expect(leftover).toBe(0);
      for (const row of rows) {
        // Equal heights within a row, so no tile leaves a gap beneath it.
        expect(Math.max(...row.heights) - Math.min(...row.heights)).toBeLessThan(1e-9);
      }
    }
  });

  it("does not strand one item on the last row", () => {
    const { rows } = rowsOf(Array(7).fill(0.8));
    expect(Math.min(...rows.map((row) => row.shares.length))).toBeGreaterThan(1);
  });

  it("does not blow a lone upright photograph up to full width", () => {
    const [tile] = justifiedWidths([0.8], DESKTOP_ROWS);
    expect(tile.share).toBeLessThan(0.6);
  });

  it("handles an empty collection", () => {
    expect(justifiedWidths([], DESKTOP_ROWS)).toEqual([]);
  });
});

describe("tileAspect", () => {
  it("limits only extreme shapes", () => {
    expect(tileAspect(1.5)).toBe(1.5);
    expect(tileAspect(10)).toBe(3);
    expect(tileAspect(0.1)).toBe(0.5);
  });
});
