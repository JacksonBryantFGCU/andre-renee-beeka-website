import { cn } from "@/lib/cn";
import type { DonationCommitment } from "@/data/types";
import { Eyebrow } from "./Eyebrow";
import { Text } from "./Text";

/**
 * "Music with purpose" — the standing disclosure that accompanies any release
 * carrying a charitable commitment.
 *
 * This is a legal statement. The wording, organization, amounts, and dates are
 * placeholders and the unverified marker must stay visible until the artists
 * approve the final text.
 */
export function DonationDisclosure({
  commitment,
  compact = false,
  className,
}: {
  commitment: DonationCommitment;
  /** Tighter padding and type, used inside order summaries. */
  compact?: boolean;
  className?: string;
}) {
  const isUnverified = commitment.verification === "unverified";

  return (
    <aside
      className={cn(
        "border-t-2 border-signal-teal bg-stage-blue text-cream",
        compact ? "px-[22px] py-[20px]" : "px-[26px] py-[24px]",
        className,
      )}
    >
      <Eyebrow className="text-[16px]" tone="dark">
        Music with purpose
      </Eyebrow>
      <Text
        className="mt-[10px] max-w-[60ch]"
        size={compact ? "xs" : "sm"}
      >
        {commitment.contribution} from{" "}
        <em className="not-italic">{commitment.releaseTitle}</em> supports the{" "}
        {commitment.organization}
        {isUnverified ? (
          <span className="text-cream-mute"> (placeholder organization)</span>
        ) : null}
        , {commitment.period}. {commitment.basis} {commitment.taxStatement}
      </Text>
      {isUnverified ? (
        <p className="mt-[10px] font-meta text-[16px] tracking-[0.1em] text-signal-teal uppercase">
          Organization, amount, and dates pending approval
        </p>
      ) : null}
    </aside>
  );
}
