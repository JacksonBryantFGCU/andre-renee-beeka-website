"use client";

import { m, useReducedMotion, useScroll, useSpring } from "motion/react";
import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A vertical rule that fills as the reader moves through a long list.
 *
 * Built for the archive on /across-the-years, and built to survive that page
 * growing: the final Drive content groups the archive by decade, and this rail
 * takes whatever it wraps — a flat list today, decade groups later — without
 * changing. The decade headings and grouped imagery reveal through the ordinary
 * `Reveal`/`Stagger` wrappers inside it.
 *
 * Purely decorative, so it is `aria-hidden`. The reading order, the list
 * semantics, and every era label are unchanged; nothing here is the only way
 * to understand where you are.
 *
 * The spring is heavily damped — it smooths the scroll input without any
 * overshoot, because a bouncing progress rule would read as playful. Under
 * `prefers-reduced-motion` the rule renders statically at full height and no
 * scroll tracking drives it.
 */
export function TimelineRail({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 85%", "end 65%"],
  });
  const scaleY = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <div className={cn("relative pl-[18px] lg:pl-[26px]", className)} ref={ref}>
      <span
        aria-hidden="true"
        className="absolute top-0 left-0 h-full w-px bg-signal-teal/25"
      />
      <m.span
        aria-hidden="true"
        className="absolute top-0 left-0 h-full w-px origin-top bg-signal-teal"
        style={reduced ? undefined : { scaleY }}
      />
      {children}
    </div>
  );
}
