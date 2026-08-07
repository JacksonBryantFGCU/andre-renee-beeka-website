"use client";

import { m } from "motion/react";
import type { ComponentType } from "react";
import type { HTMLMotionProps } from "motion/react";

/**
 * The HTML tags the motion wrappers can render as.
 *
 * `Reveal` and `Stagger` are polymorphic so a reveal never costs the markup
 * its semantics: a list stays an `<ol>`, a figure stays a `<figure>`, and no
 * page gains a decorative `<div>` purely to animate.
 *
 * Only `m.*` components appear here. The site runs `LazyMotion` in `strict`
 * mode, where the full `motion.*` components throw on sight — see
 * `MotionProvider` for why.
 */
const tags = {
  article: m.article,
  div: m.div,
  figure: m.figure,
  footer: m.footer,
  h2: m.h2,
  header: m.header,
  li: m.li,
  nav: m.nav,
  ol: m.ol,
  p: m.p,
  section: m.section,
  span: m.span,
  ul: m.ul,
};

export type MotionTag = keyof typeof tags;

/**
 * Each `m.*` component has its own precisely-typed props, so indexing the map
 * yields a union that TypeScript cannot usefully spread into. The single cast
 * here buys ordinary typing at every call site; the props the wrappers pass
 * are checked against `HTMLMotionProps` regardless of which tag is chosen.
 */
export const motionTags = tags as unknown as Record<
  MotionTag,
  ComponentType<HTMLMotionProps<"div">>
>;
