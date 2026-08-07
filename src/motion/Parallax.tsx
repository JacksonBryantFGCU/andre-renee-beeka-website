"use client";

import { m, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { distance } from "./config";

/**
 * Bounded scroll-linked depth for a single decorative image.
 *
 * The whole effect is one transform on one element, driven by Motion's own
 * scroll tracking — there is no scroll event listener, no wheel or touch
 * handler, and native scrolling is untouched. Nothing on the site scroll-jacks
 * or smooth-scrolls.
 *
 * "Bounded" is the point: travel is capped at `distance.parallax`, so the
 * image drifts by a couple of dozen pixels across the entire scroll of its
 * section and never detaches from the layout. The child is inset slightly
 * beyond its frame so the drift can never expose an edge.
 *
 * Under `prefers-reduced-motion` no transform is applied at all and this is a
 * plain positioned `<div>`. The hooks still run — they must, unconditionally —
 * but their output is discarded.
 *
 * This is one of only two scroll-linked effects on the site; the other is the
 * archive timeline. Scroll-linked motion is not used globally.
 */
export function Parallax({
  children,
  strength = distance.parallax,
  className,
}: {
  children: ReactNode;
  /** Maximum pixels of drift across the section's scroll. */
  strength?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);

  // Progress runs 0 → 1 as the element travels from filling the viewport top
  // to leaving it, which keeps the drift tied to this section alone.
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [0, strength]);

  return (
    <div className={cn("relative overflow-hidden", className)} ref={ref}>
      {/* The negative inset is the drift budget: the child overhangs its frame
          by more than `strength`, so no edge can be revealed at either end. */}
      <m.div
        className="absolute inset-[-5%]"
        style={reduced ? undefined : { y }}
      >
        {children}
      </m.div>
    </div>
  );
}
