import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Horizontal shell. Gutters are 22px below 760px and 40px from 760px up,
 * matching the approved design.
 */
const widths = {
  site: "max-w-site",
  order: "max-w-order",
  quote: "max-w-quote",
  narrow: "max-w-narrow",
  tight: "max-w-tight",
} as const;

export type ContainerWidth = keyof typeof widths;

export function Container({
  as: Tag = "div",
  width = "site",
  className,
  children,
}: {
  as?: "div" | "section" | "header" | "footer" | "nav";
  width?: ContainerWidth;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      className={cn(
        "mx-auto w-full px-[22px] md:px-[40px]",
        widths[width],
        className,
      )}
    >
      {children}
    </Tag>
  );
}
