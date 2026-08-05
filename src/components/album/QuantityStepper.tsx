"use client";

import { useId } from "react";

const MIN = 1;
const MAX = 9;

/**
 * Quantity control for physical formats. Prototype state only — nothing is
 * persisted, and no order exists to attach it to.
 */
export function QuantityStepper({
  value,
  onChange,
}: {
  value: number;
  onChange: (next: number) => void;
}) {
  const labelId = useId();
  const outputId = useId();

  return (
    <div>
      <span
        className="mb-[9px] block font-meta text-[17px] tracking-[0.12em] text-graphite uppercase"
        id={labelId}
      >
        Quantity
      </span>
      <div className="flex items-center border border-sand bg-sleeve">
        <button
          aria-controls={outputId}
          aria-label="Decrease quantity"
          className="h-[52px] w-[48px] cursor-pointer border-0 bg-transparent text-[19px] text-ink transition-colors duration-200 hover:bg-sand disabled:cursor-not-allowed disabled:text-disabled-fg disabled:hover:bg-transparent"
          disabled={value <= MIN}
          onClick={() => onChange(Math.max(MIN, value - 1))}
          type="button"
        >
          <span aria-hidden="true">−</span>
        </button>
        <output
          aria-labelledby={labelId}
          className="w-[44px] text-center text-[18px]"
          id={outputId}
        >
          {value}
        </output>
        <button
          aria-controls={outputId}
          aria-label="Increase quantity"
          className="h-[52px] w-[48px] cursor-pointer border-0 bg-transparent text-[19px] text-ink transition-colors duration-200 hover:bg-sand disabled:cursor-not-allowed disabled:text-disabled-fg disabled:hover:bg-transparent"
          disabled={value >= MAX}
          onClick={() => onChange(Math.min(MAX, value + 1))}
          type="button"
        >
          <span aria-hidden="true">+</span>
        </button>
      </div>
    </div>
  );
}
