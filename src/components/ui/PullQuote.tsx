import { cn } from "@/lib/cn";

/**
 * Pull quotes sit on Archive Teal.
 *
 * `inline` is the bordered block used beside body copy; `feature` is the
 * centred, full-width statement that occupies a section of its own.
 */
export function PullQuote({
  quote,
  attribution,
  variant = "inline",
  className,
}: {
  quote: string;
  attribution: string;
  variant?: "inline" | "feature";
  className?: string;
}) {
  if (variant === "feature") {
    return (
      <blockquote className={cn("text-center", className)}>
        <p className="font-display text-[33px] leading-[1.14] md:text-[40px] lg:text-[52px]">
          “{quote}”
        </p>
        <footer className="mt-[18px] font-meta text-[17px] tracking-[0.14em] text-signal-teal uppercase">
          {attribution}
        </footer>
      </blockquote>
    );
  }

  return (
    <blockquote
      className={cn(
        "border-l-[3px] border-signal-teal bg-archive-teal px-[26px] py-[22px] text-cream",
        className,
      )}
    >
      <p className="font-display text-[26px] leading-[1.18] md:text-[34px]">
        “{quote}”
      </p>
      <footer className="mt-[12px] font-meta text-[16px] tracking-[0.12em] text-signal-teal uppercase">
        {attribution}
      </footer>
    </blockquote>
  );
}
