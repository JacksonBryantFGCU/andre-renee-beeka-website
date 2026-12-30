"use client";

import { useState } from "react";
import { trackAnalyticsEvent } from "@/analytics/track";
import { Button } from "@/components/ui/Button";

type Status = "idle" | "pending" | "error";

/**
 * The download action for a `validPaid` `/purchase/success` state.
 *
 * Receives only the Checkout Session ID — already public in the page URL,
 * nothing more sensitive is passed down. Every request to `/api/download`
 * re-authorizes fresh server-side (see `src/commerce/download-authorization.ts`);
 * this component never receives or renders an object key or presigned URL
 * during server rendering, only after a successful fetch response.
 */
export function DownloadAction({
  sessionId,
  supportEmail = null,
}: {
  sessionId: string;
  /** From Studio → Site Settings, for a customer whose download keeps failing. */
  supportEmail?: string | null;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [lastFilename, setLastFilename] = useState<string | null>(null);
  const [failureCount, setFailureCount] = useState(0);

  async function handleDownload() {
    if (status === "pending") return;
    setStatus("pending");

    // A verified purchaser asked for their album download. The payload is one
    // enum value — never the Session ID, the filename, the object key, or the
    // presigned URL, none of which this component even holds at this point.
    //
    // NOTE: this event does not currently reach any provider, and that is
    // correct rather than broken. `/purchase/**` is excluded from analytics
    // entirely (see `src/analytics/routes.ts`), because its URL carries a
    // Stripe Session ID and excluding the route is stronger than trusting
    // every provider to ignore a query string. The call site stays because
    // this is where the event belongs the day that policy is revisited with a
    // Session-ID-free return URL. `pnpm analytics:diagnose` reports it.
    trackAnalyticsEvent("paid_download_requested", { purchaseType: "album" });

    try {
      const response = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      const data: unknown = await response.json().catch(() => null);
      const downloadUrl =
        response.ok &&
        data &&
        typeof data === "object" &&
        "downloadUrl" in data &&
        typeof data.downloadUrl === "string"
          ? data.downloadUrl
          : null;
      const filename =
        data && typeof data === "object" && "filename" in data && typeof data.filename === "string"
          ? data.filename
          : null;

      if (!downloadUrl) {
        setStatus("error");
        setFailureCount((count) => count + 1);
        return;
      }

      setLastFilename(filename);
      setFailureCount(0);
      setStatus("idle");
      window.location.assign(downloadUrl);
    } catch {
      setStatus("error");
      setFailureCount((count) => count + 1);
    }
  }

  return (
    <div className="mt-[26px]">
      <Button
        aria-busy={status === "pending"}
        className="min-w-[220px]"
        disabled={status === "pending"}
        onClick={handleDownload}
        size="lg"
      >
        {status === "pending" ? "Preparing download…" : "Download Album"}
      </Button>

      {lastFilename ? (
        <p className="mt-[12px] text-[16px] text-graphite">
          {lastFilename} — this link expires shortly. You can request a new one anytime while
          this purchase remains valid.
        </p>
      ) : (
        <p className="mt-[12px] text-[16px] text-graphite">
          Your link is generated fresh each time you click and expires shortly after.
        </p>
      )}

      {status === "error" ? (
        <p aria-live="polite" className="mt-[10px] text-[16px] text-graphite" role="alert">
          We couldn&apos;t prepare your download. Please try again
          {failureCount >= 2 && supportEmail ? (
            <>
              {" "}
              — if this keeps happening,{" "}
              <a className="underline underline-offset-2" href={`mailto:${supportEmail}`}>
                contact us
              </a>
              .
            </>
          ) : (
            "."
          )}
        </p>
      ) : null}
    </div>
  );
}
