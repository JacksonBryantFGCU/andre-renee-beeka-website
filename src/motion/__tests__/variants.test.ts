/**
 * Tests for the shared motion variants and tokens.
 *
 * These assert the properties that keep the motion system safe, not the exact
 * numbers a designer might tune. The point is that no future variant can be
 * added that hides content permanently, animates a layout property, or drifts
 * outside the agreed timing bands — not that `fadeUp` travels exactly 20px.
 */
import type { Variants } from "motion/react";
import { describe, expect, it } from "vitest";
import { distance, duration, ease, stagger, viewport } from "../config";
import {
  fade,
  fadeUp,
  fadeUpSm,
  revealVariants,
  rise,
  scaleIn,
  staggerContainer,
  type RevealVariant,
} from "../variants";

type States = Record<string, Record<string, number | Record<string, unknown>>>;

/**
 * `Variants` allows a variant to be a resolver function, which none of these
 * are — every one is a plain target object. Narrowing here keeps the
 * assertions readable instead of casting at each property access.
 */
const states = (variants: Variants) => variants as States;

const ENTRIES = Object.entries(revealVariants) as [
  RevealVariant,
  (delay?: number) => Variants,
][];

/** Properties that trigger layout or paint and must never be animated. */
const FORBIDDEN_PROPERTIES = [
  "width",
  "height",
  "top",
  "left",
  "right",
  "bottom",
  "margin",
  "marginTop",
  "padding",
  "paddingTop",
  "boxShadow",
  "filter",
  "backdropFilter",
];

describe("reveal variants", () => {
  it("exposes every variant the wrappers can be asked for", () => {
    expect(ENTRIES.map(([name]) => name).sort()).toEqual([
      "fade",
      "fadeUp",
      "fadeUpSm",
      "rise",
      "scaleIn",
    ]);
  });

  it.each(ENTRIES)("%s ends fully visible", (_name, build) => {
    const { visible } = states(build());

    // The single most important invariant in the whole motion system: a
    // reveal that could settle below full opacity would leave content
    // permanently unreadable.
    expect(visible.opacity ?? 1).toBe(1);
  });

  it.each(ENTRIES)("%s ends with neutral transforms", (_name, build) => {
    const { visible } = states(build());

    expect(visible.y ?? 0).toBe(0);
    expect(visible.x ?? 0).toBe(0);
    expect(visible.scale ?? 1).toBe(1);
  });

  it.each(ENTRIES)("%s animates only opacity and transforms", (_name, build) => {
    const variants = states(build());

    for (const state of Object.values(variants)) {
      for (const property of Object.keys(state)) {
        expect(FORBIDDEN_PROPERTIES).not.toContain(property);
      }
    }
  });

  it.each(ENTRIES)("%s starts from a modest offset, never a dramatic one", (_name, build) => {
    const { hidden } = states(build());

    expect(Math.abs((hidden.y as number) ?? 0)).toBeLessThanOrEqual(24);
    // Nothing zooms in from far away or flies in from off-screen.
    expect((hidden.scale as number) ?? 1).toBeGreaterThanOrEqual(0.97);
    expect((hidden.x as number) ?? 0).toBe(0);
  });

  it.each(ENTRIES)("%s applies the delay it is given", (_name, build) => {
    const withoutDelay = states(build()).visible.transition as { delay: number };
    const withDelay = states(build(0.25)).visible.transition as { delay: number };

    // A delay passed as a `transition` prop would be overridden by the
    // variant's own transition, so it has to be built in here.
    expect(withoutDelay.delay).toBe(0);
    expect(withDelay.delay).toBe(0.25);
  });

  it.each(ENTRIES)("%s uses the shared easing curve", (_name, build) => {
    const { transition } = states(build()).visible as unknown as {
      transition: { ease: number[] };
    };

    expect(transition.ease).toEqual(ease.standard);
  });

  it("keeps `rise` transform-only, so an LCP candidate never fades", () => {
    const variants = states(rise());

    // /, /about, /albums, /across-the-years, /press, /contact and the album
    // page all use this for a headline or a `priority` image.
    expect(variants.hidden).not.toHaveProperty("opacity");
    expect(variants.visible).not.toHaveProperty("opacity");
    expect(variants.hidden.y).toBe(distance.reveal);
  });

  it("gives `fade` no travel at all", () => {
    expect(states(fade()).hidden).toEqual({ opacity: 0 });
  });

  it("makes `fadeUpSm` travel less than `fadeUp`", () => {
    expect(states(fadeUpSm()).hidden.y as number).toBeLessThan(
      states(fadeUp()).hidden.y as number,
    );
  });

  it("keeps `scaleIn` subtle enough not to read as a zoom", () => {
    expect(states(scaleIn()).hidden.scale).toBeGreaterThanOrEqual(0.98);
    expect(states(scaleIn()).hidden.scale).toBeLessThan(1);
  });
});

describe("stagger container", () => {
  it("carries no visual state, so it can never hide its children", () => {
    expect(states(staggerContainer()).hidden).toEqual({});
  });

  it("schedules children with the requested step and lead-in", () => {
    const { transition } = states(staggerContainer(0.08, 0.2)).visible as unknown as {
      transition: { staggerChildren: number; delayChildren: number };
    };

    expect(transition.staggerChildren).toBe(0.08);
    expect(transition.delayChildren).toBe(0.2);
  });

  it("defaults to the shared stagger step", () => {
    const { transition } = states(staggerContainer()).visible as unknown as {
      transition: { staggerChildren: number };
    };

    expect(transition.staggerChildren).toBe(stagger.base);
  });
});

describe("motion tokens stay inside the agreed bands", () => {
  it("keeps every duration in its band", () => {
    expect(duration.micro).toBeGreaterThanOrEqual(0.15);
    expect(duration.micro).toBeLessThanOrEqual(0.22);
    expect(duration.ui).toBeGreaterThanOrEqual(0.22);
    expect(duration.ui).toBeLessThanOrEqual(0.3);
    expect(duration.section).toBeGreaterThanOrEqual(0.45);
    expect(duration.section).toBeLessThanOrEqual(0.65);
    expect(duration.hero).toBeGreaterThanOrEqual(0.65);
    expect(duration.hero).toBeLessThanOrEqual(0.9);
  });

  it("orders the durations from shortest to longest", () => {
    expect(duration.micro).toBeLessThan(duration.ui);
    expect(duration.ui).toBeLessThan(duration.section);
    expect(duration.section).toBeLessThan(duration.hero);
  });

  it("keeps reveal travel and stagger steps modest", () => {
    expect(distance.reveal).toBeGreaterThanOrEqual(16);
    expect(distance.reveal).toBeLessThanOrEqual(24);
    expect(stagger.tight).toBeGreaterThanOrEqual(0.05);
    expect(stagger.loose).toBeLessThanOrEqual(0.09);
  });

  it("bounds scroll-linked travel", () => {
    // The hero drift is capped here. An unbounded parallax is what makes a
    // page feel like it is fighting the scrollbar.
    expect(distance.parallax).toBeLessThanOrEqual(40);
  });

  it("reveals content once, never on every viewport crossing", () => {
    expect(viewport.once).toBe(true);
  });

  it("triggers tall sections on a small fraction of their height", () => {
    // A high `amount` on a section taller than the viewport would never be
    // satisfied, and the content would never appear.
    expect(viewport.amount).toBeLessThanOrEqual(0.3);
  });
});
