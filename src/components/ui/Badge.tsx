import { cn } from "@/lib/cn";
import type { AlbumAvailability } from "@/data/types";

const availabilityStyles: Record<
  AlbumAvailability,
  { label: string; className: string }
> = {
  available: { label: "Available", className: "bg-stage-blue text-cream" },
  soldOut: { label: "Sold out", className: "bg-amp-black text-cream" },
  comingSoon: { label: "Coming soon", className: "bg-signal-teal text-amp-black" },
};

const base =
  "font-meta text-[16px] tracking-[0.12em] uppercase px-[12px] py-[7px] whitespace-nowrap";

/** Availability flag pinned to the top-left of album artwork. */
export function AvailabilityBadge({
  availability,
  className,
}: {
  availability: AlbumAvailability;
  className?: string;
}) {
  const { label, className: tone } = availabilityStyles[availability];
  return <span className={cn(base, tone, className)}>{label}</span>;
}

/** Archive Teal flag marking a release with a donation commitment. */
export function CauseBadge({ className }: { className?: string }) {
  return (
    <span className={cn(base, "bg-archive-teal text-cream", className)}>
      Cause
    </span>
  );
}
