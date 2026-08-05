"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { Meta } from "@/components/ui/Meta";
import { isPhysicalFormat } from "@/data/albums";
import type { Album, AlbumFormat } from "@/data/types";
import { FormatSelector } from "./FormatSelector";
import { QuantityStepper } from "./QuantityStepper";

/**
 * Format, quantity, and purchase action.
 *
 * All state is prototype-only: nothing is stored, no order is created, and no
 * payment provider is connected. When `album.purchase.kind` becomes `external`
 * with an `href`, the button turns into a working link with no structural
 * change to this component.
 */
export function PurchasePanel({
  album,
  className,
}: {
  album: Album;
  className?: string;
}) {
  const [formatId, setFormatId] = useState<AlbumFormat["id"] | undefined>(
    album.formats[0]?.id,
  );
  const [quantity, setQuantity] = useState(1);

  const selected = album.formats.find((format) => format.id === formatId);
  const purchasable = album.availability === "available" && album.formats.length > 0;
  const purchaseEnabled =
    purchasable && album.purchase.kind === "external" && Boolean(album.purchase.href);
  const showQuantity = purchasable && selected && isPhysicalFormat(selected.id);

  // Digital-commerce readiness is format-level and distinct from the
  // album-level external retailer link above. It never enables a working
  // payment button in this phase — only the disabled-state copy changes.
  const digitalNote =
    purchasable && !purchaseEnabled && selected?.id === "digital"
      ? {
          unavailable: "Online purchasing will be available at launch.",
          configuring: "Digital purchasing is being configured.",
          testReady: "Digital checkout setup is complete — test purchases are coming soon.",
          physical: undefined,
        }[selected.commerceReadiness]
      : undefined;

  function onSelectFormat(id: AlbumFormat["id"]) {
    setFormatId(id);
    // A different format is a different product; start the count over.
    setQuantity(1);
  }

  return (
    <div className={cn("border border-sand bg-cream p-[26px]", className)}>
      <div className="flex flex-wrap items-baseline gap-[14px]">
        <span className="font-display text-[36px] leading-none md:text-[44px]">
          {selected ? `$${selected.price.toFixed(2)}` : "Price TBA"}
        </span>
        <Meta className="text-graphite" size="base">
          {selected ? selected.label : "Details to follow"}
        </Meta>
      </div>

      {purchasable && album.formats.length > 0 ? (
        <div className="mt-[20px]">
          <FormatSelector
            formats={album.formats}
            onSelect={onSelectFormat}
            selectedId={selected?.id ?? album.formats[0].id}
          />
        </div>
      ) : null}

      <div className="mt-[22px] flex flex-wrap items-end gap-[16px]">
        {showQuantity ? (
          <QuantityStepper onChange={setQuantity} value={quantity} />
        ) : null}

        {album.availability === "soldOut" ? (
          <Button className="min-w-[220px] flex-1" disabled size="xl">
            Sold Out
          </Button>
        ) : album.availability === "comingSoon" ? (
          <Button className="min-w-[220px] flex-1" disabled size="xl">
            Coming Soon
          </Button>
        ) : purchaseEnabled && album.purchase.href ? (
          <Button
            className="min-w-[220px] flex-1"
            external
            href={album.purchase.href}
            size="xl"
          >
            Buy Album
          </Button>
        ) : (
          <Button className="min-w-[220px] flex-1" disabled size="xl">
            Buy Album
          </Button>
        )}
      </div>

      <Meta className="mt-[16px] block text-graphite" size="base" tracking="tight">
        {album.availability === "soldOut"
          ? "This pressing has sold out."
          : album.availability === "comingSoon"
            ? "Release date and pricing to be announced."
            : purchaseEnabled
              ? "Purchases are completed on the artists' storefront."
              : (digitalNote ?? "Online purchasing will be available at launch.")}
      </Meta>
    </div>
  );
}
