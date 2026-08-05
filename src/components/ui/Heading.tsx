import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Display headings. Always Instrument Serif at weight 400.
 *
 * The approved design steps every heading down at its two breakpoints:
 * h1-scale headings become 64px below 1000px and 50px below 760px, h2-scale
 * headings become 40px then 33px, h3-scale headings become 26px. Sizes are only
 * ever stepped down, never up.
 */
const sizes = {
  /* h1 scale */
  brand: "text-[50px] leading-[0.96] md:text-[64px] lg:text-[104px]",
  hero: "text-[50px] leading-[0.98] tracking-[-0.01em] md:text-[64px] lg:text-[96px]",
  archive: "text-[50px] leading-[0.98] md:text-[64px] lg:text-[88px]",
  page: "text-[50px] leading-none md:text-[64px] lg:text-[80px]",
  pageSm: "text-[50px] leading-none md:text-[64px] lg:text-[76px]",
  album: "text-[50px] leading-[1.02] md:text-[64px] lg:text-[68px]",
  order: "text-[50px] leading-[1.02] md:text-[58px]",

  /* h2 scale */
  sectionLg: "text-[33px] leading-[1.02] md:text-[40px] lg:text-[56px]",
  section: "text-[33px] leading-[1.04] md:text-[40px] lg:text-[52px]",
  sectionMd: "text-[33px] leading-[1.04] md:text-[40px] lg:text-[50px]",
  sectionSm: "text-[33px] leading-[1.06] md:text-[40px] lg:text-[46px]",
  panel: "text-[33px] leading-[1.04] md:text-[40px] lg:text-[44px]",

  /* h3 scale and below */
  card: "text-[26px] leading-[1.06] md:text-[34px]",
  tile: "text-[26px] leading-[1.1] md:text-[32px]",
  sub: "text-[26px] leading-[1.1] md:text-[30px]",
  item: "text-[22px] leading-[1.1] md:text-[24px]",
} as const;

export type HeadingSize = keyof typeof sizes;

interface HeadingProps {
  as?: "h1" | "h2" | "h3" | "h4" | "p" | "div" | "span";
  size?: HeadingSize;
  className?: string;
  children: ReactNode;
}

export function Heading({
  as: Tag = "h2",
  size = "section",
  className,
  children,
}: HeadingProps) {
  return (
    <Tag className={cn("font-display font-normal", sizes[size], className)}>
      {children}
    </Tag>
  );
}
