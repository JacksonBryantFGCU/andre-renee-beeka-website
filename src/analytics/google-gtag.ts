/**
 * The GA4 command layer, kept out of the React component so every command
 * this site sends to Google can be asserted in a plain Node test.
 *
 * Each function takes the window-like object it operates on, so a test passes
 * a recording stub and reads back the exact `dataLayer` contents. Nothing here
 * touches the DOM; loading the tag itself is the component's job.
 *
 * ## What is configured, and what is refused
 *
 * - **Consent Mode** is initialised with every storage type denied, then
 *   `analytics_storage` alone is granted. `ad_storage`, `ad_user_data`, and
 *   `ad_personalization` stay denied permanently — there is no code path that
 *   grants them.
 * - `allow_google_signals: false` — no cross-device/advertising signals.
 * - `allow_ad_personalization_signals: false` — no advertising audiences.
 * - `send_page_view: false` — GA4's automatic page view reads
 *   `location.href`, which on a Checkout return page would carry a Stripe
 *   Session ID. We send our own instead, built from origin + pathname by
 *   `analyticsPageLocation`. (GA4 is never loaded on `/purchase` at all; this
 *   is the second guard, not the first.)
 * - No `user_id`, no `user_properties`, no user-provided data, no enhanced
 *   conversions, no ecommerce parameters. `initializeGoogleAnalytics` sends
 *   the complete config — if a field is not written here, it is not sent.
 *
 * GA4 is only ever initialised after the visitor has chosen "Allow analytics";
 * this module has no other entry point.
 */
import { analyticsPageLocation, analyticsPathname } from "./routes";
import type { SanitizedAnalyticsEvent } from "./events";

/** The `gtag` queue interface, as the official snippet defines it. */
export interface GtagWindow {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  location?: { origin?: string; pathname?: string };
  __beekaGaInitialized?: boolean;
}

/**
 * Declared on `Window` so the real browser object satisfies the interface
 * above without a cast, while tests can still pass a plain recording object.
 */
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __beekaGaInitialized?: boolean;
  }
}

/**
 * Installs `dataLayer`/`gtag` exactly as Google's snippet does.
 *
 * `arguments` (not a rest parameter) is required: the tag library reads the
 * queued entries as `arguments` objects, and an array pushed in their place is
 * silently ignored.
 */
function ensureGtag(target: GtagWindow): (...args: unknown[]) => void {
  if (!target.dataLayer) target.dataLayer = [];
  if (!target.gtag) {
    const dataLayer = target.dataLayer;
    target.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      dataLayer.push(arguments);
    };
  }
  return target.gtag;
}

/**
 * Brings up GA4 for a consenting visitor. Idempotent: calling it twice (a
 * re-render, a fast preference toggle) configures the property once.
 */
export function initializeGoogleAnalytics(target: GtagWindow, measurementId: string): void {
  const gtag = ensureGtag(target);
  if (target.__beekaGaInitialized) return;
  target.__beekaGaInitialized = true;

  // Denied first, so anything the tag does between load and the update below
  // happens without storage.
  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
  });
  // The visitor allowed analytics. Advertising stays denied — permanently.
  gtag("consent", "update", { analytics_storage: "granted" });

  gtag("js", new Date());
  gtag("config", measurementId, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
}

/**
 * Revokes analytics storage.
 *
 * Called when a visitor who had allowed analytics switches to "Essential
 * only" without reloading. The tag cannot be unloaded from a live page, so the
 * honest thing is to tell it to stop using storage and to stop sending it
 * anything — which is what this plus unregistering the dispatcher achieves.
 * A reload then leaves GA4 unloaded entirely.
 */
export function denyGoogleAnalyticsStorage(target: GtagWindow): void {
  if (!target.gtag) return;
  target.gtag("consent", "update", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
  });
}

/**
 * Sends one page view for a sanitized path.
 *
 * Returns `false` without sending anything when the path is excluded, which is
 * how `/purchase/success` stays out of GA4 even if this were somehow reached.
 */
export function sendGoogleAnalyticsPageView(target: GtagWindow, pathname: string): boolean {
  const path = analyticsPathname(pathname);
  if (path === null || !target.gtag) return false;

  const origin = target.location?.origin ?? "";
  const location = analyticsPageLocation(origin, path);

  target.gtag("event", "page_view", {
    page_path: path,
    ...(location ? { page_location: location } : {}),
  });
  return true;
}

/**
 * Forwards an already-sanitized custom event.
 *
 * The payload is whatever `sanitizeAnalyticsEvent` produced and nothing else —
 * no page location, no referrer, no identifiers are added here.
 */
export function sendGoogleAnalyticsEvent(target: GtagWindow, event: SanitizedAnalyticsEvent): void {
  if (!target.gtag) return;
  target.gtag("event", event.name, { ...event.props });
}

/** The tag URL for a measurement ID. No extra parameters are appended. */
export function googleTagSrc(measurementId: string): string {
  return `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
}
