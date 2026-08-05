"use client";

import { cn } from "@/lib/cn";
import type { AlbumFormat } from "@/data/types";

/**
 * Format choice. Native buttons in a group, so arrow keys are not required —
 * Tab reaches each option and `aria-pressed` reports the selection.
 */
export function FormatSelector({
  formats,
  selectedId,
  onSelect,
  disabled = false,
}: {
  formats: AlbumFormat[];
  selectedId: AlbumFormat["id"];
  onSelect: (id: AlbumFormat["id"]) => void;
  disabled?: boolean;
}) {
  return (
    <div
      aria-label="Choose a format"
      className="flex flex-wrap gap-[10px]"
      role="group"
    >
      {formats.map((format) => {
        const selected = format.id === selectedId;

        return (
          <button
            aria-pressed={selected}
            className={cn(
              "border px-[20px] py-[13px] font-meta text-[18px] tracking-[0.08em] whitespace-nowrap uppercase transition-colors duration-200",
              selected
                ? "border-stage-blue bg-stage-blue text-cream"
                : "border-sand bg-transparent text-ink hover:border-ink",
              disabled
                ? "cursor-not-allowed border-disabled-bg bg-disabled-bg text-disabled-fg hover:border-disabled-bg"
                : "cursor-pointer",
            )}
            disabled={disabled}
            key={format.id}
            onClick={() => onSelect(format.id)}
            type="button"
          >
            {format.label} · ${format.price.toFixed(2)}
          </button>
        );
      })}
    </div>
  );
}
