"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { Meta } from "@/components/ui/Meta";
import { isPhysicalFormat } from "@/data/albums";
import type { Album, AlbumFormat } from "@/data/types";
import { FormatSelector } from "./FormatSelector";
import { QuantityStepper } from "./QuantityStepper";

const CHECKOUT_ERROR_MESSAGE = "Something went wrong starting checkout. Please try again.";

/**
 * Format, quantity, and purchase action.
 *
 * Physical-format purchasing is prototype-only: nothing is stored, no order
 * is created. Digital-format purchasing, when the selected format's
 * `commerceReadiness` is `"testReady"`, submits only `{ albumSlug, formatId }`
 * to `POST /api/checkout` and redirects to Stripe-hosted test Checkout — see
 * `src/app/api/checkout/route.ts` for everything trusted server-side.
 */
export function PurchasePanel({
  album,
  cancelled = false,
  className,
}: {
  album: Album;
  /** Whether the browser just returned from a cancelled Checkout attempt. */
  cancelled?: boolean;
  className?: string;
}) {
  const [formatId, setFormatId] = useState<AlbumFormat["id"] | undefined>(
    album.formats[0]?.id,
  );
  const [quantity, setQuantity] = useState(1);
  const [checkoutStatus, setCheckoutStatus] = useState<"idle" | "pending" | "error">("idle");

  const selected = album.formats.find((format) => format.id === formatId);
  const purchasable = album.availability === "available" && album.formats.length > 0;
  const purchaseEnabled =
    purchasable && album.purchase.kind === "external" && Boolean(album.purchase.href);
  const showQuantity = purchasable && selected && isPhysicalFormat(selected.id);
  const isDigitalSelected = selected?.id === "digital";
  const digitalCheckoutEnabled =
    purchasable && isDigitalSelected && selected?.commerceReadiness === "testReady";

  async function handleBuyDigital() {
    if (checkoutStatus === "pending" || !selected) return;
    setCheckoutStatus("pending");

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ albumSlug: album.slug, formatId: selected.id }),
      });
      const data: unknown = await response.json().catch(() => null);
      const url =
        response.ok && data && typeof data === "object" && "url" in data && typeof data.url === "string"
          ? data.url
          : null;

      if (!url) {
        setCheckoutStatus("error");
        return;
      }

      window.location.assign(url);
    } catch {
      setCheckoutStatus("error");
    }
  }

  // Digital-commerce readiness is format-level and distinct from the
  // album-level external retailer link above. Only `"testReady"` enables a
  // working Checkout button — every other digital state stays a disabled
  // button with explanatory copy.
  const digitalNote =
    selected && isDigitalSelected && !digitalCheckoutEnabled
      ? {
          unavailable: "Online purchasing will be available at launch.",
          configuring: "Digital purchasing is being configured.",
          testReady: undefined,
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
        ) : isDigitalSelected ? (
          <Button
            aria-busy={checkoutStatus === "pending"}
            className="min-w-[220px] flex-1"
            disabled={!digitalCheckoutEnabled || checkoutStatus === "pending"}
            onClick={handleBuyDigital}
            size="xl"
          >
            {checkoutStatus === "pending" ? "Starting checkout…" : "Buy Album"}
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

      {isDigitalSelected && cancelled ? (
        <p aria-live="polite" className="mt-[14px] text-[16px] text-graphite" role="status">
          Checkout was cancelled — no payment was completed. You can try again anytime.
        </p>
      ) : null}

      {isDigitalSelected && checkoutStatus === "error" ? (
        <p aria-live="polite" className="mt-[14px] text-[16px] text-graphite" role="alert">
          {CHECKOUT_ERROR_MESSAGE}
        </p>
      ) : null}

      <Meta className="mt-[16px] block text-graphite" size="base" tracking="tight">
        {album.availability === "soldOut"
          ? "This pressing has sold out."
          : album.availability === "comingSoon"
            ? "Release date and pricing to be announced."
            : isDigitalSelected
              ? digitalCheckoutEnabled
                ? "You'll complete this test purchase on Stripe's secure checkout."
                : (digitalNote ?? "Online purchasing will be available at launch.")
              : purchaseEnabled
                ? "Purchases are completed on the artists' storefront."
                : "Online purchasing will be available at launch."}
      </Meta>
    </div>
  );
}
