import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const tones = {
  /** On sleeve cream: Electric Denim, deepening on hover. */
  light: "text-denim hover:text-denim-deep",
  /** On black / blue / teal: Stage Cream, Signal Teal on hover. */
  dark: "text-cream hover:text-signal-teal",
} as const;

interface TextLinkProps {
  href: string;
  tone?: keyof typeof tones;
  /** Opens in a new tab and appends the ↗ mark. */
  external?: boolean;
  className?: string;
  children: ReactNode;
}

export function TextLink({
  href,
  tone = "light",
  external = false,
  className,
  children,
}: TextLinkProps) {
  const classes = cn(
    "underline-offset-[3px] transition-colors duration-200 hover:underline",
    tones[tone],
    className,
  );

  const label = (
    <>
      {children}
      {external ? (
        <>
          <span aria-hidden="true"> ↗</span>
          <span className="sr-only"> (opens in a new tab)</span>
        </>
      ) : null}
    </>
  );

  if (external) {
    return (
      <a className={classes} href={href} rel="noopener noreferrer" target="_blank">
        {label}
      </a>
    );
  }

  return (
    <Link className={classes} href={href}>
      {label}
    </Link>
  );
}
