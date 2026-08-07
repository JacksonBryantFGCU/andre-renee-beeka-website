import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Square buttons — the design uses no border radius and no shadow anywhere.
 * Every variant carries a 1px border so filled and outlined buttons share a
 * height, and hover is a 200ms colour change.
 *
 * The only movement is a 1px press: `active:` rather than `hover:`, so it
 * reads as tactile feedback on touch (where there is no hover) as well as with
 * a pointer. It is deliberately not a hover lift — a button that moves under
 * the cursor is harder to hit. Disabled buttons are excluded, and the global
 * reduced-motion rule collapses the transition.
 */
const variants = {
  /** Filled action on light surfaces. */
  primary:
    "bg-stage-blue text-cream border-stage-blue hover:bg-denim hover:border-denim",
  /** Filled action on dark surfaces. */
  primaryOnDark:
    "bg-cream text-amp-black border-cream hover:bg-sleeve hover:border-sleeve",
  /** Outlined action on light surfaces; fills with ink on hover. */
  outline: "bg-transparent text-ink border-ink hover:bg-ink hover:text-cream",
  /** Outlined action on dark surfaces; fills with cream on hover. */
  outlineOnDark:
    "bg-transparent text-cream border-smoke hover:bg-cream hover:text-amp-black hover:border-cream",
} as const;

const sizes = {
  sm: "px-[18px] py-[11px] text-[15px]",
  md: "px-[22px] py-[13px] text-[15px]",
  lg: "px-[28px] py-[16px] text-[16px]",
  xl: "px-[30px] py-[17px] text-[16px]",
} as const;

const base =
  "inline-flex items-center justify-center gap-2 rounded-none border font-semibold " +
  "whitespace-nowrap cursor-pointer duration-200 " +
  "transition-[background-color,border-color,color,transform] " +
  "active:translate-y-px disabled:active:translate-y-0 motion-reduce:transform-none " +
  "disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-fg " +
  "disabled:border-disabled-bg disabled:hover:bg-disabled-bg";

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;

interface StyleProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
}

type ButtonProps = StyleProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & {
    href?: undefined;
  };

type LinkProps = StyleProps & {
  href: string;
  /** Renders a plain anchor that opens in a new tab. */
  external?: boolean;
};

function buttonClasses({ variant, size, fullWidth, className }: StyleProps) {
  return cn(
    base,
    variants[variant ?? "primary"],
    sizes[size ?? "lg"],
    fullWidth && "w-full",
    className,
  );
}

export function Button(props: ButtonProps | LinkProps) {
  if (props.href !== undefined) {
    const { href, external, children, ...style } = props as LinkProps;
    const classes = buttonClasses({ ...style, children });

    if (external) {
      return (
        <a
          className={classes}
          href={href}
          rel="noopener noreferrer"
          target="_blank"
        >
          {children}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      );
    }

    return (
      <Link className={classes} href={href}>
        {children}
      </Link>
    );
  }

  const { variant, size, fullWidth, className, children, ...buttonProps } =
    props as ButtonProps;

  return (
    <button
      className={buttonClasses({ variant, size, fullWidth, className, children })}
      {...buttonProps}
      type={buttonProps.type ?? "button"}
    >
      {children}
    </button>
  );
}
