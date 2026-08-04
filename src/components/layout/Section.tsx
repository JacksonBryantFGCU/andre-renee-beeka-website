import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Container, type ContainerWidth } from "./Container";

/**
 * A full-bleed band of colour with a contained inner column.
 *
 * The site's rhythm comes from alternating these tones — black, midnight blue,
 * sleeve cream, archive teal — rather than from spacing or decoration.
 */
const tones = {
  black: "bg-amp-black text-cream",
  blue: "bg-stage-blue text-cream",
  teal: "bg-archive-teal text-cream",
  sleeve: "bg-sleeve text-ink",
  cream: "bg-cream text-ink",
} as const;

/** Vertical rhythm values taken directly from the design. */
const spacing = {
  none: "",
  xs: "py-[44px]",
  sm: "py-[64px]",
  md: "py-[76px]",
  lg: "py-[88px]",
  xl: "py-[96px]",
} as const;

export type SectionTone = keyof typeof tones;
export type SectionSpacing = keyof typeof spacing;

export function Section({
  as: Tag = "section",
  tone = "sleeve",
  spacing: space = "lg",
  width = "site",
  className,
  innerClassName,
  children,
}: {
  as?: "section" | "div" | "footer";
  tone?: SectionTone;
  spacing?: SectionSpacing;
  width?: ContainerWidth;
  className?: string;
  innerClassName?: string;
  children: ReactNode;
}) {
  return (
    <Tag className={cn(tones[tone], className)}>
      <Container className={cn(spacing[space], innerClassName)} width={width}>
        {children}
      </Container>
    </Tag>
  );
}
