import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const sizes = {
  xs: "text-[16px]",
  sm: "text-[17px]",
  base: "text-[18px]",
  lg: "text-[19px]",
  xl: "text-[22px]",
} as const;

const trackings = {
  tight: "tracking-[0.08em]",
  base: "tracking-[0.1em]",
  wide: "tracking-[0.12em]",
} as const;

interface MetaProps {
  as?: "span" | "div" | "p" | "dt" | "li";
  size?: keyof typeof sizes;
  tracking?: keyof typeof trackings;
  className?: string;
  /** Set when the text is referenced by `aria-describedby`, as in form errors. */
  id?: string;
  children: ReactNode;
}

/**
 * Barlow Condensed metadata: dates, formats, track numbers, availability,
 * collaborator labels. Never used for body copy.
 */
export function Meta({
  as: Tag = "span",
  size = "sm",
  tracking = "base",
  className,
  id,
  children,
}: MetaProps) {
  return (
    <Tag
      id={id}
      className={cn(
        "font-meta uppercase",
        sizes[size],
        trackings[tracking],
        className,
      )}
    >
      {children}
    </Tag>
  );
}
