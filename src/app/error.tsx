"use client";

import { useEffect } from "react";
import { Section } from "@/components/layout/Section";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Text } from "@/components/ui/Text";

/**
 * Route-level error boundary for every public page.
 *
 * Deliberately says nothing specific. `error.message` on a production build
 * is React's redacted placeholder rather than the real message, but the
 * `digest` is a real server-log correlation ID and `error.message` in
 * development is whatever threw — which for this application means Sanity
 * connection details, a provider error string, or a configuration value.
 * None of that belongs in front of a visitor, so nothing from the error
 * object is rendered at all. The server-side log already has it.
 *
 * The specific, honest failure states this project cares about are handled
 * where they happen and are *not* routed here: Sanity unavailable falls back
 * to placeholder content (`fetchFromSanity`), an unknown album slug calls
 * `notFound()`, a failed Checkout or download reports its own sanitized
 * message, an audio preview that will not load disables its control, and a
 * contact form that cannot be delivered says so. This boundary exists for the
 * genuinely unexpected case only.
 *
 * The root layout supplies the <main> landmark, header, and footer, so this
 * renders only the page body — this is `error.tsx`, not `global-error.tsx`.
 */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Console only, server-side already has the stack. No message, no digest
    // in the browser console either — a shared screen is a shared screen.
    console.error("[error-boundary] a route failed to render");
  }, [error]);

  return (
    <Section spacing="xl" tone="black" width="tight">
      <Eyebrow tone="dark">Something went wrong</Eyebrow>
      <Heading as="h1" className="mt-[14px]" size="album">
        This page didn&rsquo;t load.
      </Heading>
      <Text className="mt-[18px] max-w-[46ch] text-smoke" size="lg">
        Something went wrong on our end. Trying again often works. If it keeps
        happening, get in touch and we&rsquo;ll look into it.
      </Text>
      <div className="mt-[30px] flex flex-wrap gap-[12px]">
        <Button onClick={reset} size="lg" variant="primaryOnDark">
          Try again
        </Button>
        <Button href="/" size="lg" variant="outlineOnDark">
          Back to home
        </Button>
        <Button href="/contact" size="lg" variant="outlineOnDark">
          Contact us
        </Button>
      </div>
    </Section>
  );
}
