import Link from "next/link";
import { cn } from "@/lib/cn";

export interface Crumb {
  label: string;
  /** Omit on the final, current item. */
  href?: string;
}

const tones = {
  dark: { text: "text-smoke", link: "text-cream hover:text-signal-teal" },
  light: { text: "text-graphite", link: "text-denim hover:text-denim-deep" },
} as const;

export function Breadcrumbs({
  items,
  tone = "dark",
  className,
}: {
  items: Crumb[];
  tone?: keyof typeof tones;
  className?: string;
}) {
  const palette = tones[tone];

  return (
    <nav aria-label="Breadcrumb">
      <ol
        className={cn(
          "flex flex-wrap items-center gap-x-2 gap-y-1 font-meta text-[17px] tracking-[0.1em] uppercase",
          palette.text,
          className,
        )}
      >
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={item.label} className="flex items-center gap-x-2">
              {item.href && !isLast ? (
                <Link
                  className={cn(
                    "underline-offset-[3px] transition-colors duration-200 hover:underline",
                    palette.link,
                  )}
                  href={item.href}
                >
                  {item.label}
                </Link>
              ) : (
                <span aria-current={isLast ? "page" : undefined}>
                  {item.label}
                </span>
              )}
              {isLast ? null : (
                <span aria-hidden="true" className="select-none">
                  /
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
