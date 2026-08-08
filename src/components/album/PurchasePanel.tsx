"use client";

import { useState } from "react";
import { trackAnalyticsEvent } from "@/analytics/track";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { Meta } from "@/components/ui/Meta";
import { isPhysicalFormat } from "@/data/albums";
import type { Album, AlbumFormat } from "@/data/types";
import { FadeIn } from "@/motion/FadeIn";
import { FormatSelector } from "./FormatSelector";
import { QuantityStepper } from "./QuantityStepper";
import { TrackSelector } from "./TrackSelector";
import { isSelectableTrack, useTrackSelection } from "./useTrackSelection";

const CHECKOUT_ERROR_MESSAGE = "Something went wrong starting checkout. Please try again.";

/**
 * Format, quantity, and purchase action.
 *
 * Physical-format purchasing is prototype-only: nothing is stored, no order
 * is created. Digital-format purchasing, when the selected format's
 * `commerceReadiness` is `"testReady"`, submits only `{ albumSlug, formatId }`
 * to `POST /api/checkout` and redirects to Stripe-hosted test Checkout — see
 * `src/app/api/checkout/route.ts` for everything trusted server-side.
 *
 * When the album has at least one individually purchasable track, the panel
 * additionally offers a purchase MODE: the whole album, or a selection of
 * tracks. The two are mutually exclusive — V1 has no combined album-plus-
 * tracks Checkout Session, and no cart. Switching modes changes nothing
 * server-side and can never start a payment; the full-album flow above is
 * untouched by it.
 */
type PurchaseMode = "album" | "tracks";
export function PurchasePanel({
  album,
  cancelled = false,
  tracksCancelled = false,
  className,
}: {
  album: Album;
  /** Whether the browser just returned from a cancelled full-album Checkout attempt. */
  cancelled?: boolean;
  /**
   * Whether the browser just returned from a cancelled TRACK Checkout
   * attempt. Kept distinct from `cancelled` so a customer who abandoned a
   * two-track purchase is not shown full-album copy.
   *
   * The selection itself is not restored — see the README note on selection
   * reset after cancellation.
   */
  tracksCancelled?: boolean;
  className?: string;
}) {
  const [formatId, setFormatId] = useState<AlbumFormat["id"] | undefined>(
    album.formats[0]?.id,
  );
  const [quantity, setQuantity] = useState(1);
  const [checkoutStatus, setCheckoutStatus] = useState<"idle" | "pending" | "error">("idle");
  // Returning from a cancelled track Checkout opens in track mode, so the
  // cancellation notice is where the customer left off rather than behind a
  // mode switch they have to find.
  const [mode, setMode] = useState<PurchaseMode>(tracksCancelled ? "tracks" : "album");

  // The selection hook is always mounted so its album-change reset runs, but
  // the mode switch only appears when there is something to select.
  const trackSelection = useTrackSelection(album.slug, album.tracks);
  const tracksPurchasable =
    album.availability === "available" && album.tracks.some(isSelectableTrack);
  const trackMode = tracksPurchasable && mode === "tracks";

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

    // The visitor deliberately started a full-album Checkout. Recorded here —
    // once, on the intent — rather than after the redirect, where a back
    // navigation and a retry would both count again. The album slug is the
    // whole payload: no format, no price, no Stripe identifier, no total. This
    // cannot throw and cannot delay the request below.
    trackAnalyticsEvent("album_checkout_started", { albumSlug: album.slug });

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
          {trackMode
            ? (trackSelection.totalDisplay ?? "Select tracks")
            : selected
              ? `$${selected.price.toFixed(2)}`
              : "Price TBA"}
        </span>
        <Meta className="text-graphite" size="base">
          {trackMode
            ? `${trackSelection.count} selected`
            : selected
              ? selected.label
              : "Details to follow"}
        </Meta>
      </div>

      {tracksPurchasable ? (
        <div
          aria-label="Choose what to buy"
          className="mt-[20px] flex flex-wrap gap-[10px]"
          role="group"
        >
          {(
            [
              ["album", "Buy Full Album"],
              ["tracks", "Select Individual Tracks"],
            ] as const
          ).map(([value, label]) => (
            <button
              aria-pressed={mode === value}
              className={cn(
                "cursor-pointer border px-[20px] py-[13px] font-meta text-[18px] tracking-[0.08em] whitespace-nowrap uppercase duration-200",
                "transition-[background-color,border-color,color,transform] active:translate-y-px motion-reduce:transform-none",
                mode === value
                  ? "border-stage-blue bg-stage-blue text-cream"
                  : "border-sand bg-transparent text-ink hover:border-ink",
              )}
              key={value}
              onClick={() => setMode(value)}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}

      {/* Each mode fades in when it is switched to. The switch itself is
          instantaneous — both branches are ordinary conditional renders, and
          the animation is presentation on top of markup that is already
          correct. Nothing here defers a Checkout request. */}
      {trackMode ? (
        <FadeIn>
          {tracksCancelled ? (
            <p aria-live="polite" className="mt-[16px] text-[16px] text-graphite" role="status">
              Track checkout was cancelled — no payment was completed. Select the tracks you want
              and try again.
            </p>
          ) : null}
          <TrackSelector
            albumSlug={album.slug}
            className="mt-[20px]"
            selection={trackSelection}
            tracks={album.tracks}
          />
        </FadeIn>
      ) : (
        <FadeIn>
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
            <FadeIn>
              <p aria-live="polite" className="mt-[14px] text-[16px] text-graphite" role="status">
                Checkout was cancelled — no payment was completed. You can try again anytime.
              </p>
            </FadeIn>
          ) : null}

          {isDigitalSelected && checkoutStatus === "error" ? (
            <FadeIn>
              <p aria-live="polite" className="mt-[14px] text-[16px] text-graphite" role="alert">
                {CHECKOUT_ERROR_MESSAGE}
              </p>
            </FadeIn>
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
        </FadeIn>
      )}
    </div>
  );
}
