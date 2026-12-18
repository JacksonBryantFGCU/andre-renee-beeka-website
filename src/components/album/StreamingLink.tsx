"use client";

import { classifyStreamingService } from "@/analytics/streaming-service";
import { trackAnalyticsEvent } from "@/analytics/track";

/**
 * One published "listen elsewhere" link on an album page.
 *
 * The markup is exactly what the album page rendered inline before — same
 * classes, same `rel`, same new-tab affordance, same screen-reader text. The
 * only addition is the click handler, which is why this is now a Client
 * Component: the album page itself stays a Server Component, and only this
 * anchor crosses the boundary.
 *
 * What is recorded is a **service**, never a URL. `classifyStreamingService`
 * maps the link to one of seven fixed values, so the event cannot carry an
 * arbitrary destination or any tracking parameter that happens to be in the
 * href. Nothing about the navigation depends on it: the handler cannot throw,
 * does not `preventDefault`, and does not delay the browser following the
 * link.
 *
 * Only published streaming links are instrumented. There is no site-wide
 * outbound-link tracker, and the footer's social links are deliberately not
 * counted.
 */
export function StreamingLink({
  className,
  href,
  label,
}: {
  className?: string;
  href: string;
  label: string;
}) {
  return (
    <a
      className={className}
      href={href}
      onClick={() =>
        trackAnalyticsEvent("outbound_streaming_clicked", {
          service: classifyStreamingService({ href, label }),
        })
      }
      rel="noopener noreferrer"
      target="_blank"
    >
      {label}
      <span aria-hidden="true"> ↗</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
