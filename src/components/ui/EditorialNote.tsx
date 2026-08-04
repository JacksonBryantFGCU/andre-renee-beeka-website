import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Eyebrow } from "./Eyebrow";
import { Text } from "./Text";

/**
 * Amplifier-black panel with a Signal Teal rule, used for editorial caveats —
 * most importantly the "pending confirmation" note on collaboration history.
 */
export function EditorialNote({
  title = "Editorial note",
  className,
  children,
}: {
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <aside
      className={cn(
        "border-l-[3px] border-signal-teal bg-amp-black px-[26px] py-[24px] text-cream",
        className,
      )}
    >
      <Eyebrow tone="dark">{title}</Eyebrow>
      <Text className="mt-[10px] max-w-[86ch] text-cream-dim" size="sm">
        {children}
      </Text>
    </aside>
  );
}
