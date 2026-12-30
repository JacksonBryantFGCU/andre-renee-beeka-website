"use client";

import { useState } from "react";
import { trackAnalyticsEvent } from "@/analytics/track";
import { Button } from "@/components/ui/Button";

/**
 * One download row per purchased track.
 *
 * Receives only the Checkout Session ID (already public in the page URL) and
 * public track display data — never an object key, a Stripe Price ID, a
 * private filename, or a presigned URL. Every click re-authorizes fresh
 * server-side against Stripe and current content; see
 * `src/commerce/track-download-authorization.ts`.
 *
 * Per-track state is deliberate: each row tracks its own pending/error status,
 * so one slow or failing track never disables the others, and a customer who
 * bought five tracks can download the four that work while we sort out the
 * fifth. No archive is built and no bulk action exists — clicking one track
 * downloads exactly that track.
 */

export interface PurchasedTrackView {
  trackId: string;
  title: string;
  trackNumber: number;
  amountLabel: string;
}

type RowStatus = "idle" | "pending" | "error" | "unavailable";

export function PurchasedTrackDownloads({
  sessionId,
  tracks,
  supportEmail = null,
}: {
  sessionId: string;
  /** From Studio → Site Settings, for a customer whose download keeps failing. */
  supportEmail?: string | null;
  tracks: PurchasedTrackView[];
}) {
  // Keyed by track ID rather than index, so status can never follow the wrong
  // row if the list is ever re-rendered in a different order.
  const [statuses, setStatuses] = useState<Record<string, RowStatus>>({});
  const [failures, setFailures] = useState<Record<string, number>>({});

  function setStatus(trackId: string, status: RowStatus) {
    setStatuses((current) => ({ ...current, [trackId]: status }));
  }

  async function handleDownload(track: PurchasedTrackView) {
    if (statuses[track.trackId] === "pending") return; // duplicate click
    setStatus(track.trackId, "pending");

    // `purchaseType` only. The track ID is deliberately left out — it is not
    // needed to answer "are paid downloads being requested", and this page is
    // one customer's purchase, so per-track detail here is closer to a
    // transaction record than to aggregate analytics.
    //
    // Like the album download above, this does not currently reach a provider:
    // `/purchase/**` is excluded from analytics because its URL carries a
    // Stripe Session ID. See `DownloadAction` and `src/analytics/routes.ts`.
    trackAnalyticsEvent("paid_download_requested", { purchaseType: "track" });

    try {
      const response = await fetch("/api/download/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, trackId: track.trackId }),
      });
      const data: unknown = await response.json().catch(() => null);
      const url =
        response.ok && data && typeof data === "object" && "url" in data && typeof data.url === "string"
          ? data.url
          : null;

      if (!url) {
        // 409 means the payment is fine but this track cannot be delivered
        // right now — a different, calmer message than a transient failure,
        // and never a suggestion that the purchase did not happen.
        setStatus(track.trackId, response.status === 409 ? "unavailable" : "error");
        setFailures((current) => ({ ...current, [track.trackId]: (current[track.trackId] ?? 0) + 1 }));
        return;
      }

      setFailures((current) => ({ ...current, [track.trackId]: 0 }));
      setStatus(track.trackId, "idle");
      // Hand off to R2 directly — the file is never proxied through Next.js,
      // and the URL is not retained in state, storage, or logs.
      window.location.assign(url);
    } catch {
      setStatus(track.trackId, "error");
      setFailures((current) => ({ ...current, [track.trackId]: (current[track.trackId] ?? 0) + 1 }));
    }
  }

  return (
    <div className="mt-[22px]">
      <ul className="m-0 list-none border-t border-sand p-0">
        {tracks.map((track) => {
          const status = statuses[track.trackId] ?? "idle";
          const failureCount = failures[track.trackId] ?? 0;

          return (
            <li className="border-b border-sand py-[14px]" key={track.trackId}>
              <div className="flex flex-wrap items-center justify-between gap-[14px]">
                <span className="flex min-w-0 items-baseline gap-[12px]">
                  <span className="font-meta text-[17px] text-graphite">
                    {String(track.trackNumber).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 text-[17px] text-ink">{track.title}</span>
                  <span className="shrink-0 font-meta text-[17px] text-graphite">
                    {track.amountLabel}
                  </span>
                </span>

                {status === "unavailable" ? (
                  <span className="font-meta text-[16px] tracking-[0.08em] text-graphite uppercase">
                    Temporarily unavailable
                  </span>
                ) : (
                  <Button
                    // The accessible name names the track, so a screen-reader
                    // user hearing the buttons in sequence can tell them apart.
                    aria-busy={status === "pending"}
                    aria-label={
                      status === "pending"
                        ? `Preparing download for ${track.title}`
                        : `Download ${track.title}`
                    }
                    disabled={status === "pending"}
                    onClick={() => handleDownload(track)}
                    size="sm"
                    variant="outline"
                  >
                    {status === "pending" ? "Preparing…" : "Download"}
                  </Button>
                )}
              </div>

              {status === "error" ? (
                <p
                  aria-live="polite"
                  className="mt-[8px] text-[16px] text-graphite"
                  role="alert"
                >
                  We couldn&apos;t prepare this download. Please try again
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

              {status === "unavailable" ? (
                <p aria-live="polite" className="mt-[8px] text-[16px] text-graphite" role="status">
                  Your payment for this track went through, but the file isn&apos;t available to
                  download at the moment.{" "}
                  {supportEmail ? (
                    <>
                      <a className="underline underline-offset-2" href={`mailto:${supportEmail}`}>
                        Contact us
                      </a>{" "}
                      and we&apos;ll get it to you.
                    </>
                  ) : (
                    "Keep this page's address and try again later."
                  )}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>

      <p className="mt-[14px] text-[16px] text-graphite">
        Each link is generated when you click and expires a few minutes later. You can request a
        new one anytime while this purchase remains valid — downloading one track never starts
        another.
      </p>
    </div>
  );
}
