import { Container } from "@/components/layout/Container";
import { Section } from "@/components/layout/Section";

/**
 * The Checkout return page makes a live Stripe call to verify the Session
 * before it can say anything truthful, so this wait is unavoidable and can be
 * seconds long. Leaving it blank invites a customer who has just paid to
 * reload or navigate away mid-verification.
 *
 * The wording is careful not to imply an outcome: verification may well
 * report that the payment did not complete.
 */
export default function PurchaseSuccessLoading() {
  return (
    <Section spacing="xl" tone="sleeve">
      <Container width="narrow">
        <p
          aria-live="polite"
          className="m-0 font-meta text-[18px] tracking-[0.1em] text-graphite uppercase"
          role="status"
        >
          Checking your payment…
        </p>
        <p className="mt-[14px] text-[16px] text-graphite">
          This can take a few seconds. Please don&rsquo;t close this page.
        </p>
      </Container>
    </Section>
  );
}
