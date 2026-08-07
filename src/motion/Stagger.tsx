"use client";

import { useReducedMotion } from "motion/react";
import { createElement, type ReactNode } from "react";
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
  amount,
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
        viewport: { ...viewport, ...(amount === undefined ? {} : { amount }) },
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
}: {
  children: ReactNode;
  as?: MotionTag;
  variant?: RevealVariant;
  className?: string;
}) {
  const reduced = useReducedMotion();

  if (reduced) {
    return createElement(as, { className }, children);
  }

  const Component = motionTags[as];

  return (
    <Component className={className} data-reveal="" variants={revealVariants[variant]()}>
      {children}
    </Component>
  );
}
