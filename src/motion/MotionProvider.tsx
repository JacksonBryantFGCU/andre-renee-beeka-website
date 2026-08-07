"use client";

import { domAnimation, LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/**
 * The site's single Motion boundary, mounted once in the root layout.
 *
 * It is a Client Component, but its children are not: they arrive as an
 * already-rendered React node from a Server Component, so wrapping the whole
 * application here costs exactly one client boundary and converts nothing.
 *
 * `features={domAnimation}` ships animations, variants, exit animations, and
 * gestures — everything this site actually uses — and leaves out `domMax`,
 * which adds the layout-projection and drag engines. Nothing here uses
 * `layout`, `layoutId`, or drag.
 *
 * Measured honestly: swapping this to `domMax` and rebuilding changed the
 * motion-bearing client chunks by roughly half a kilobyte gzipped, so under
 * Turbopack with `motion@13` the two feature bundles are not being split apart
 * as the documentation implies. `domAnimation` is kept anyway — it costs
 * nothing, it is the architecture Motion asks for, and it will benefit from
 * any future improvement in how the package is bundled. The saving is not the
 * main reason to keep it; the guardrail below is.
 *
 * `strict` is that guardrail: with it on, using a full `motion.*` component
 * anywhere throws immediately instead of quietly working, which is what keeps
 * the codebase on `m` and off the layout/drag features. A static test asserts
 * the same at source level — see `__tests__/motion-architecture.test.ts`.
 *
 * `reducedMotion="user"` is the global backstop for `prefers-reduced-motion`.
 * The wrappers do not rely on it alone: each one checks `useReducedMotion()`
 * and drops its animation entirely, so content is present and final on first
 * paint rather than merely transform-free.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
