import type { Metadata } from "next";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/layout/Container";
import { Section } from "@/components/layout/Section";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import { DownloadAction } from "@/components/purchase/DownloadAction";
import { getAlbumBySlug } from "@/content";
import { verifyCheckoutSession, type SessionVerificationOutcome } from "@/commerce/session-verifier";
import {
  verifyTrackCheckoutSession,
  type TrackSessionVerificationOutcome,
} from "@/commerce/track-session-verifier";

/**
 * Static, share-hostile metadata.
 *
 * `noindex, nofollow` keeps this page out of search results; `next.config.ts`
 * additionally sends `Cache-Control: private, no-store` and
 * `Referrer-Policy: same-origin` for this path, and `robots.txt` disallows
 * `/purchase`. There is deliberately no canonical URL, no Open Graph block,
 * and no Twitter card: this page exists for exactly one customer and one
 * Session, and every one of those fields would make it look shareable. The
 * Session ID never appears in any metadata field.
 */
export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false, nocache: true },
};

/**
 * Server-verified Checkout return page.
 *
 * This page never grants a download — it only reports whether the Stripe
 * test payment verified, using `verifyCheckoutSession` (server-only). Phase
 * 7D will attach real fulfillment; until then the copy is explicit that the
 * redirect itself is not delivery.
 */

function formatAmount(amountMinorUnits: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(amountMinorUnits / 100);
}

const STATE_COPY: Partial<Record<SessionVerificationOutcome["outcome"], { heading: string; body: string }>> = {
  validUnpaid: {
    heading: "Payment not completed",
    body: "This Checkout session hasn't been paid yet. If you closed the Stripe page before finishing, you can try again from the album page.",
  },
  expired: {
    heading: "Checkout session expired",
    body: "This Checkout session is no longer valid. Please start a new purchase from the album page.",
  },
  invalidSessionId: {
    heading: "We couldn't verify this session",
    body: "The checkout link looks incomplete or malformed. Please return to the album and try again.",
  },
  notFound: {
    heading: "We couldn't find this session",
    body: "This checkout session could not be located. Please return to the album and try again.",
  },
  metadataMismatch: {
    heading: "We couldn't verify this purchase",
    body: "This session's details didn't match our records. Please return to the album and try again.",
  },
  priceMismatch: {
    heading: "We couldn't verify this purchase",
    body: "This session's price didn't match our records. Please return to the album and try again.",
  },
  amountMismatch: {
    heading: "We couldn't verify this purchase",
    body: "This session's amount didn't match our records. Please return to the album and try again.",
  },
  currencyMismatch: {
    heading: "We couldn't verify this purchase",
    body: "This session's currency didn't match our records. Please return to the album and try again.",
  },
  lineItemMismatch: {
    heading: "We couldn't verify this purchase",
    body: "This session's items didn't match our records. Please return to the album and try again.",
  },
  wrongMode: {
    heading: "We couldn't verify this purchase",
    body: "This session isn't a purchase session. Please return to the album and try again.",
  },
  liveModeRejected: {
    heading: "We couldn't verify this purchase",
    body: "This session isn't a test-mode session. Please return to the album and try again.",
  },
  stripeUnavailable: {
    heading: "Stripe is temporarily unavailable",
    body: "We couldn't reach Stripe to verify this session. Please try again shortly.",
  },
};

const TRACK_STATE_COPY: Partial<
  Record<TrackSessionVerificationOutcome["outcome"], { heading: string; body: string }>
> = {
  validUnpaidTracks: {
    heading: "Payment not completed",
    body: "This track checkout hasn't been paid yet. If you closed the Stripe page before finishing, you can select your tracks and try again from the album page.",
  },
  expired: {
    heading: "Checkout session expired",
    body: "This checkout session is no longer valid. Please select your tracks again from the album page.",
  },
  unknownPrice: {
    heading: "We couldn't itemize this purchase",
    body: "This payment went through, but we can't match every item to a track on this album. Please contact us and we'll sort it out.",
  },
  duplicateLineItem: {
    heading: "We couldn't verify this purchase",
    body: "This session lists the same item more than once. Please contact us and we'll sort it out.",
  },
  invalidQuantity: {
    heading: "We couldn't verify this purchase",
    body: "This session's item quantities didn't match our records. Please contact us and we'll sort it out.",
  },
  mixedCurrency: {
    heading: "We couldn't verify this purchase",
    body: "This session mixes currencies, which we don't support. Please contact us and we'll sort it out.",
  },
  amountMismatch: {
    heading: "We couldn't verify this purchase",
    body: "This session's total didn't match its items. Please contact us and we'll sort it out.",
  },
  lineItemMismatch: {
    heading: "We couldn't verify this purchase",
    body: "This session's items didn't match our records. Please return to the album and try again.",
  },
};

/**
 * Track-purchase result.
 *
 * Shows what was bought and for how much, and says plainly that delivery is
 * not connected yet. Never renders a download control, an R2 object key, a
 * private filename, a Stripe Price ID, raw metadata, the customer's email, or
 * any part of the Stripe Session — the verifier does not return those, which
 * is what makes that guarantee structural rather than a matter of care here.
 */
async function TrackPurchaseResult({
  result,
  sessionId,
}: {
  result: TrackSessionVerificationOutcome;
  sessionId: string;
}) {
  void sessionId; // Never rendered, never linked — kept out of the markup entirely.

  if (result.outcome === "validPaidTracks") {
    const album = await getAlbumBySlug(result.albumSlug);

    return (
      <Section spacing="xl" tone="sleeve">
        <Container width="narrow">
          <Meta className="text-graphite" size="base">
            Test mode
          </Meta>
          <Heading as="h1" className="mt-[10px]" size="section">
            Test payment confirmed
          </Heading>
          <Text className="mt-[18px] text-ink-soft" size="intro">
            {album ? album.title : "This album"} —{" "}
            {result.tracks.length === 1 ? "1 track" : `${result.tracks.length} tracks`}
          </Text>

          <ul className="mt-[22px] list-none border-t border-sand p-0">
            {result.tracks.map((track) => (
              <li
                className="flex items-baseline justify-between gap-[16px] border-b border-sand py-[11px]"
                key={track.trackId}
              >
                <span className="flex min-w-0 items-baseline gap-[12px]">
                  <span className="font-meta text-[17px] text-graphite">
                    {String(track.trackNumber).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 text-[17px] text-ink">{track.title}</span>
                </span>
                <span className="shrink-0 font-meta text-[17px] text-graphite">
                  {formatAmount(track.amountSubtotal, track.currency)}
                </span>
              </li>
            ))}
          </ul>

          <p className="mt-[16px] flex items-baseline justify-between gap-[16px] text-[18px]">
            <span className="font-meta tracking-[0.08em] text-graphite uppercase">Total paid</span>
            <span className="font-display text-[26px]">
              {formatAmount(result.amountTotal, result.currency)}
            </span>
          </p>

          <Text className="mt-[18px] text-graphite" size="base">
            This is a Stripe test-mode transaction — no real charge was made.
          </Text>

          <Text className="mt-[14px] text-graphite" size="base">
            Downloads for individual tracks are still being connected, so there is nothing to
            download from this page yet. Your payment is recorded with Stripe.
          </Text>

          {album ? (
            <Button className="mt-[22px]" href={`/albums/${album.slug}`} size="lg" variant="outline">
              Back to album
            </Button>
          ) : null}
        </Container>
      </Section>
    );
  }

  const copy = TRACK_STATE_COPY[result.outcome] ?? {
    heading: "We couldn't verify this purchase",
    body: "Please return to the album and try again.",
  };

  return (
    <Section spacing="xl" tone="sleeve">
      <Container width="narrow">
        <Heading as="h1" size="section">
          {copy.heading}
        </Heading>
        <Text className="mt-[18px] text-ink-soft" size="intro">
          {copy.body}
        </Text>
        <Button className="mt-[26px]" href="/albums" size="lg">
          Back to albums
        </Button>
      </Container>
    </Section>
  );
}

export default async function PurchaseSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id: sessionId } = await searchParams;

  const result = sessionId
    ? await verifyCheckoutSession(sessionId)
    : ({ outcome: "invalidSessionId" } as const);

  // Dispatch to the track verifier only when the album verifier reports
  // missing album/format metadata — the signature of a Session this album
  // flow did not create. Ordering it this way keeps the established
  // full-album path at exactly one Stripe call, unchanged by this phase; a
  // track purchase costs a second read, which is acceptable on a page that
  // renders once after checkout.
  if (result.outcome === "metadataMismatch" && sessionId) {
    const trackResult = await verifyTrackCheckoutSession(sessionId);
    if (trackResult.outcome !== "wrongPurchaseKind") {
      return <TrackPurchaseResult result={trackResult} sessionId={sessionId} />;
    }
  }

  if (result.outcome === "validPaid") {
    const album = await getAlbumBySlug(result.albumSlug);
    return (
      <Section spacing="xl" tone="sleeve">
        <Container width="narrow">
          <Meta className="text-graphite" size="base">
            Test mode
          </Meta>
          <Heading as="h1" className="mt-[10px]" size="section">
            Test payment confirmed
          </Heading>
          <Text className="mt-[18px] text-ink-soft" size="intro">
            {album ? album.title : "Your album"} — {formatAmount(result.amountTotal, result.currency)}
          </Text>
          <Text className="mt-[14px] text-graphite" size="base">
            Test payment confirmed. This is a Stripe test-mode transaction — no real charge was
            made.
          </Text>

          {/* `sessionId` is guaranteed defined here: this branch only renders
              when `verifyCheckoutSession` returned `validPaid`, which requires
              a non-empty, shape-valid session id. */}
          <DownloadAction sessionId={sessionId as string} />

          {album ? (
            <Button className="mt-[18px]" href={`/albums/${album.slug}`} size="lg" variant="outline">
              Back to album
            </Button>
          ) : null}
        </Container>
      </Section>
    );
  }

  const copy = STATE_COPY[result.outcome] ?? {
    heading: "We couldn't verify this purchase",
    body: "Please return to the album and try again.",
  };

  return (
    <Section spacing="xl" tone="sleeve">
      <Container width="narrow">
        <Heading as="h1" size="section">
          {copy.heading}
        </Heading>
        <Text className="mt-[18px] text-ink-soft" size="intro">
          {copy.body}
        </Text>
        <Button className="mt-[26px]" href="/albums" size="lg">
          Back to albums
        </Button>
      </Container>
    </Section>
  );
}
