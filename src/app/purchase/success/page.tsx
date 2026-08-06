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

export default async function PurchaseSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id: sessionId } = await searchParams;

  const result = sessionId
    ? await verifyCheckoutSession(sessionId)
    : ({ outcome: "invalidSessionId" } as const);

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
