"use client";

import { useReducedMotion } from "motion/react";
import { createElement, type ReactNode } from "react";
import { viewport } from "./config";
import { motionTags, type MotionTag } from "./elements";
import { revealVariants, type RevealVariant } from "./variants";

export interface RevealProps {
  children: ReactNode;
  /** Rendered element. Defaults to a `<div>`; pass the real tag to keep semantics. */
  as?: MotionTag;
  variant?: RevealVariant;
  /** Seconds to offset this reveal against a neighbouring one. */
  delay?: number;
  /** Fraction of the element that must be visible before it reveals. */
  amount?: number;
  /**
   * Runs the reveal on mount instead of on viewport entry. For content that is
   * already on screen at load — a hero — where waiting for a scroll event that
   * will never come would leave it hidden.
   */
  onMount?: boolean;
  className?: string;
}

/**
 * Reveals its children once, either on mount or when they enter the viewport.
 *
 * Three properties matter more than the animation itself:
 *
 *  - Under `prefers-reduced-motion` this renders a plain element with no
 *    Motion attached at all. Content is final on first paint; there is no
 *    transform, no opacity ramp, and nothing to wait for.
 *  - The reveal runs once. Scrolling a section out of view and back does not
 *    replay it.
 *  - Every instance carries `data-reveal`, which the `<noscript>` rule in the
 *    root layout targets to force the final state when scripting is off.
 *
 * One layout caveat, because it is easy to get wrong: this applies a transform
 * to the element, and a transformed ancestor becomes the containing block for
 * `position: fixed` and breaks `position: sticky` on its descendants. Never
 * wrap the sticky header, the gallery's sticky tab strip, the album page's
 * sticky artwork column, or anything rendering a modal — reveal the content
 * inside them instead.
 */
export function Reveal({
  children,
  as = "div",
  variant = "fadeUp",
  delay = 0,
  amount,
  onMount = false,
  className,
}: RevealProps) {
  const reduced = useReducedMotion();

  if (reduced) {
    return createElement(as, { className }, children);
  }

  const Component = motionTags[as];
  const animation = onMount
    ? { animate: "visible" as const }
    : {
        whileInView: "visible" as const,
        viewport: { ...viewport, ...(amount === undefined ? {} : { amount }) },
      };

  return (
    <Component
      className={className}
      data-reveal=""
      initial="hidden"
      variants={revealVariants[variant](delay)}
      {...animation}
    >
      {children}
    </Component>
  );
}
