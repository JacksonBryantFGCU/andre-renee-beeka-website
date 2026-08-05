import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Body copy. Always Archivo. */
const sizes = {
  /** Hero lede — 21/1.6 */
  lede: "text-[21px] leading-[1.6]",
  /** Page lede — 20/1.65 */
  intro: "text-[20px] leading-[1.65]",
  /** Large body — 19/1.7 */
  lg: "text-[19px] leading-[1.7]",
  /** Body — 18/1.72 */
  base: "text-[18px] leading-[1.72]",
  /** Small body — 17/1.65 */
  sm: "text-[17px] leading-[1.65]",
  /** Fine print — 16/1.7 */
  xs: "text-[16px] leading-[1.7]",
} as const;

export type TextSize = keyof typeof sizes;

interface TextProps {
  as?: "p" | "div" | "span" | "li";
  size?: TextSize;
  className?: string;
  children: ReactNode;
}

export function Text({
  as: Tag = "p",
  size = "sm",
  className,
  children,
}: TextProps) {
  return <Tag className={cn(sizes[size], className)}>{children}</Tag>;
}
