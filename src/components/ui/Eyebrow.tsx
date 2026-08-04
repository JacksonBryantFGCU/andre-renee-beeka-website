import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface EyebrowProps {
  as?: "span" | "div" | "p" | "h2";
  /** Signal Teal on dark surfaces, Electric Denim on light ones. */
  tone?: "dark" | "light";
  /** Adds the short rule the hero eyebrow carries. */
  withRule?: boolean;
  className?: string;
  children: ReactNode;
}

const tones = {
  dark: "text-signal-teal",
  light: "text-denim",
} as const;

/** Barlow Condensed 17px / .14em uppercase section label. */
export function Eyebrow({
  as: Tag = "span",
  tone = "light",
  withRule = false,
  className,
  children,
}: EyebrowProps) {
  const label = (
    <Tag
      className={cn(
        "font-meta text-[17px] tracking-[0.14em] uppercase",
        tones[tone],
        className,
      )}
    >
      {children}
    </Tag>
  );

  if (!withRule) return label;

  return (
    <span className="flex items-center gap-[14px]">
      <span
        aria-hidden="true"
        className={cn(
          "h-[2px] w-[34px] shrink-0",
          tone === "dark" ? "bg-signal-teal" : "bg-denim",
        )}
      />
      {label}
    </span>
  );
}
