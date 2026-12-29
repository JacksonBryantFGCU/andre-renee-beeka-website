/**
 * Justified-row layout for the gallery.
 *
 * Every photograph and video keeps its own shape. Items are split, in order,
 * into rows; within a row each item's width is proportional to its aspect
 * ratio, which makes every frame in the row the same height and makes the row
 * fill the page exactly. There are no fixed columns, so there is no cell an
 * oddly shaped photograph can fail to fill.
 *
 * Only ratios are involved, never pixels, so the result is computed during
 * server rendering and stays correct at any width.
 */
import type { GalleryImage, MediaRatio } from "@/data/types";

/** Gap between tiles, in pixels. Must match the grid's `gap-[16px]`. */
export const TILE_GAP = 16;

/**
 * The range of shapes a tile may take. A panorama or a very tall phone photo
 * beyond it is trimmed in the grid only — the viewer shows it whole.
 */
const MIN_ASPECT = 0.5;
const MAX_ASPECT = 3;

export interface RowOptions {
  /** Combined aspect ratio (row width ÷ row height) rows aim for. */
  target: number;
  /**
   * Narrowest combined ratio allowed to fill the page. Applies only when a
   * collection has a single row: one upright photograph on its own would
   * otherwise be far taller than the screen, so it is centered instead.
   */
  minimum: number;
}

export const TABLET_ROWS: RowOptions = { target: 1.8, minimum: 1.1 };
export const DESKTOP_ROWS: RowOptions = { target: 2.7, minimum: 1.5 };

const RATIO_VALUES: Record<MediaRatio, number> = {
  "4/5": 4 / 5,
  "3/2": 3 / 2,
  "4/3": 4 / 3,
  "16/9": 16 / 9,
  "1/1": 1,
};

/** Width ÷ height of the whole item, as the viewer shows it. */
export function itemAspect(item: GalleryImage): number {
  return item.aspect ?? RATIO_VALUES[item.media.ratio];
}

/** Width ÷ height of the item's tile in the grid. */
export function tileAspect(aspect: number): number {
  return Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, aspect));
}

export interface TileWidth {
  /** CSS width of the tile. */
  width: string;
  /** Approximate share of the row, 0–1, for the image `sizes` hint. */
  share: number;
}

/**
 * Splits `aspects` into rows whose combined ratios are, overall, as close to
 * the target as possible, and returns each tile's width. Considering every row
 * together, rather than filling them greedily, is what stops the last row from
 * being left with a single stranded item.
 */
export function justifiedWidths(
  aspects: readonly number[],
  { target, minimum }: RowOptions,
): TileWidth[] {
  const count = aspects.length;
  // best[i]: lowest cost of laying out the first i items; from[i]: where the
  // last of those rows starts.
  const best = [0, ...Array<number>(count).fill(Infinity)];
  const from = Array<number>(count + 1).fill(0);

  for (let end = 1; end <= count; end += 1) {
    let sum = 0;
    for (let start = end - 1; start >= 0; start -= 1) {
      sum += aspects[start];
      const cost = best[start] + Math.log(sum / target) ** 2;
      if (cost < best[end]) {
        best[end] = cost;
        from[end] = start;
      }
    }
  }

  const widths: TileWidth[] = [];
  for (let end = count; end > 0; end = from[end]) {
    const row = aspects.slice(from[end], end);
    const sum = row.reduce((total, aspect) => total + aspect, 0);
    const isOnlyRow = row.length === count;
    const fill = isOnlyRow ? Math.max(sum, minimum) : sum;
    const gaps = (row.length - 1) * TILE_GAP;

    widths.unshift(
      ...row.map((aspect) => {
        const share = aspect / fill;
        return {
          share,
          // The hair subtracted keeps sub-pixel rounding from ever pushing the
          // last tile of a full row onto the next line.
          width: `calc((100% - ${gaps}px) * ${share.toFixed(5)} - 0.1px)`,
        };
      }),
    );
  }
  return widths;
}
