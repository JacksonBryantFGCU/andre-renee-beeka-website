/**
 * Motion design tokens.
 *
 * The site's motion is a design system, not a set of one-off numbers: every
 * animated component reaches for a value here rather than inventing its own.
 * The bands below are deliberate, and the whole system is restrained — the
 * approved v3 design has no motion at all, so anything added has to read as
 * editorial punctuation rather than decoration.
 *
 * This module is pure data. It imports nothing, runs on the server, and is
 * unit-tested directly — see `src/motion/__tests__/`.
 */

/** Seconds, because that is what Motion's `transition.duration` expects. */
export const duration = {
  /** Micro interaction: hover, press, icon swap. */
  micro: 0.18,
  /** Small UI transition: status message, mode switch, menu item. */
  ui: 0.26,
  /** Section reveal: a heading or a card grid entering the viewport. */
  section: 0.55,
  /** Hero entrance. The longest value in the system. */
  hero: 0.75,
} as const;

/**
 * One easing curve for entrances and one for exits, used everywhere.
 *
 * `standard` decelerates into rest without overshoot — no spring bounce
 * anywhere in the system, which would read as playful rather than cinematic.
 * `exit` accelerates away, so dismissals feel decisive instead of reluctant.
 */
export const ease: {
  standard: [number, number, number, number];
  exit: [number, number, number, number];
} = {
  standard: [0.22, 0.61, 0.36, 1],
  exit: [0.4, 0, 1, 1],
};

/** Pixels of travel. Reveals move a short distance or they read as jumpy. */
export const distance = {
  /** Typical vertical reveal. */
  reveal: 20,
  /** Reveal for dense or repeated items, where 20px would feel busy. */
  revealSm: 12,
  /** Entrance travel for a small state change, e.g. a status message. */
  nudge: 6,
  /** Maximum scroll-linked travel. Bounded on purpose — see README. */
  parallax: 28,
} as const;

/** Seconds between siblings in a stagger. */
export const stagger = {
  tight: 0.05,
  base: 0.07,
  loose: 0.09,
} as const;

/**
 * Viewport-reveal defaults.
 *
 * `once` is not negotiable: a reveal that replays every time the reader
 * scrolls a section in and out of view turns reading into a light show.
 * `amount` stays low so tall sections still trigger, and the negative bottom
 * margin holds the reveal until the element is properly on screen.
 */
export const viewport = {
  once: true,
  amount: 0.2,
  margin: "0px 0px -80px 0px",
} as const;
