import type { Variants } from "motion/react";
import { distance, duration, ease, stagger } from "./config";

/**
 * The site's reveal variants.
 *
 * Every variant is a factory taking an optional delay, because Motion resolves
 * a variant's own `transition` ahead of the `transition` prop — a delay passed
 * alongside a variant would simply be ignored. Building it into the variant is
 * the only way a caller can offset one reveal against another.
 *
 * Two invariants hold for all of them, and are asserted in the tests:
 *
 *  1. The `visible` state always lands on `opacity: 1` and neutral transforms.
 *     No variant can leave content permanently hidden or displaced.
 *  2. Only `opacity` and transform properties are animated — never width,
 *     height, or any other layout-triggering value.
 *
 * These objects are plain data and import no React, so they are unit-tested
 * directly rather than through a rendered component.
 */

/** Shared entrance transition. */
function enter(delay: number, seconds: number = duration.section) {
  return { duration: seconds, ease: ease.standard, delay };
}

/** Opacity only. The safest reveal, and the one reduced-motion users could keep. */
export function fade(delay = 0): Variants {
  return {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: enter(delay) },
  };
}

/** The default: a short rise with a fade. Used for most section content. */
export function fadeUp(delay = 0): Variants {
  return {
    hidden: { opacity: 0, y: distance.reveal },
    visible: { opacity: 1, y: 0, transition: enter(delay) },
  };
}

/** Denser variant of `fadeUp` for repeated items, where 20px reads as busy. */
export function fadeUpSm(delay = 0): Variants {
  return {
    hidden: { opacity: 0, y: distance.revealSm },
    visible: { opacity: 1, y: 0, transition: enter(delay) },
  };
}

/**
 * Transform only — the element never drops below full opacity.
 *
 * This exists for one reason: an element that fades in cannot be the Largest
 * Contentful Paint until the fade finishes, so fading the hero headline would
 * push LCP out by the length of the animation. Sliding it into place costs
 * nothing, because the browser paints it immediately at full opacity.
 */
export function rise(delay = 0): Variants {
  return {
    hidden: { y: distance.reveal },
    visible: { y: 0, transition: enter(delay, duration.hero) },
  };
}

/** A barely-there scale for imagery. Kept above 0.98 so nothing reads as zooming. */
export function scaleIn(delay = 0): Variants {
  return {
    hidden: { opacity: 0, scale: 0.985 },
    visible: { opacity: 1, scale: 1, transition: enter(delay) },
  };
}

export const revealVariants = {
  fade,
  fadeUp,
  fadeUpSm,
  rise,
  scaleIn,
} as const;

export type RevealVariant = keyof typeof revealVariants;

/**
 * Stagger container.
 *
 * Carries no visual state of its own — it only schedules its children, so a
 * container is never itself responsible for hiding anything.
 */
export function staggerContainer(
  step: number = stagger.base,
  delayChildren = 0,
): Variants {
  return {
    hidden: {},
    visible: { transition: { staggerChildren: step, delayChildren } },
  };
}
