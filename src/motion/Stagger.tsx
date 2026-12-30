"use client";

import { useReducedMotion, type MotionStyle } from "motion/react";
import { createElement, type CSSProperties, type ReactNode } from "react";
import { stagger as staggerTokens, viewport } from "./config";
import { motionTags, type MotionTag } from "./elements";
import { revealVariants, staggerContainer, type RevealVariant } from "./variants";

/**
 * Stagger container.
 *
 * Replaces the element that already wraps a group — a grid `<div>`, a card
 * `<ul>`, a track `<ol>` — so a stagger adds no wrapper to the markup. Pass
 * the group's existing classes straight through as `className`.
 *
 * The container holds no visual state: it schedules its children and nothing
 * more, so it can never be the reason something stays hidden. Each child is a
 * `StaggerItem`, which inherits the animation rather than declaring its own.
 *
 * Under `prefers-reduced-motion` both halves render as plain elements.
 */
export function Stagger({
  children,
  as = "div",
  step = staggerTokens.base,
  delayChildren = 0,
  amount = 0,
  onMount = false,
  className,
  "aria-label": ariaLabel,
}: {
  children: ReactNode;
  as?: MotionTag;
  /** Seconds between siblings. */
  step?: number;
  /** Seconds before the first child starts. */
  delayChildren?: number;
  /**
   * Share of the group that must be on screen before it starts. Zero, because
   * a long list can be so tall that no larger share ever fits on a phone, and
   * its cards would then stay hidden.
   */
  amount?: number;
  /** Runs on mount rather than on viewport entry — see `Reveal`. */
  onMount?: boolean;
  className?: string;
  /**
   * Forwarded so a container that replaces a landmark — a `<nav>`, most often
   * — keeps the accessible name it had before it was animated.
   */
  "aria-label"?: string;
}) {
  const reduced = useReducedMotion();

  if (reduced) {
    return createElement(as, { className, "aria-label": ariaLabel }, children);
  }

  const Component = motionTags[as];
  const animation = onMount
    ? { animate: "visible" as const }
    : {
        whileInView: "visible" as const,
        viewport: { ...viewport, amount },
      };

  return (
    <Component
      aria-label={ariaLabel}
      className={className}
      initial="hidden"
      variants={staggerContainer(step, delayChildren)}
      {...animation}
    >
      {children}
    </Component>
  );
}

/**
 * One member of a `Stagger`.
 *
 * Declares only its variants — the parent container supplies `initial` and the
 * animation target, which is what makes the stagger schedule work.
 */
export function StaggerItem({
  children,
  as = "div",
  variant = "fadeUpSm",
  className,
  style,
}: {
  children: ReactNode;
  as?: MotionTag;
  variant?: RevealVariant;
  className?: string;
  /** Layout values only. Opacity and transform belong to the variant. */
  style?: CSSProperties;
}) {
  const reduced = useReducedMotion();

  if (reduced) {
    return createElement(as, { className, style }, children);
  }

  const Component = motionTags[as];

  return (
    <Component
      className={className}
      data-reveal=""
      style={style as MotionStyle}
      variants={revealVariants[variant]()}
    >
      {children}
    </Component>
  );
}
