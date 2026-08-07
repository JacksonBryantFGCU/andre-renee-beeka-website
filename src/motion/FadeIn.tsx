"use client";

import { useReducedMotion } from "motion/react";
import { createElement, type ReactNode } from "react";
import { distance, duration, ease } from "./config";
import { motionTags, type MotionTag } from "./elements";

/**
 * Entrance for content that appears in response to something the visitor did:
 * a status message, a cancellation notice, a switched purchase mode.
 *
 * Distinct from `Reveal` on purpose. A reveal is tied to the viewport and runs
 * once; this runs whenever the element mounts, which for state-driven content
 * is exactly when it should. It is short — a state change that takes half a
 * second to become readable is worse than no animation.
 *
 * This animates presentation only. It never gates the element's presence in
 * the accessibility tree, and it is never applied to a live region, a focus
 * target, or a price — those must be correct the instant they render, so the
 * wrapper goes inside them rather than around them.
 */
export function FadeIn({
  children,
  as = "div",
  travel = distance.nudge,
  className,
}: {
  children: ReactNode;
  as?: MotionTag;
  /** Pixels of upward travel. Pass 0 for a pure fade. */
  travel?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();

  if (reduced) {
    return createElement(as, { className }, children);
  }

  const Component = motionTags[as];

  return (
    <Component
      animate={{ opacity: 1, y: 0 }}
      className={className}
      initial={{ opacity: 0, y: travel }}
      transition={{ duration: duration.ui, ease: ease.standard }}
    >
      {children}
    </Component>
  );
}
