/**
 * Vercel Web Analytics command layer.
 *
 * ## Why there is no `@vercel/analytics` dependency
 *
 * Vercel serves both of its analytics clients from the deployment's **own
 * origin** — `/_vercel/insights/script.js` and
 * `/_vercel/speed-insights/script.js` — and the npm packages are thin wrappers
 * that inject exactly those two script tags plus the queue shim below. Doing
 * it directly here means:
 *
 * - no dependency to carry for a capability that may never be switched on for
 *   this project (see the plan warning about Vercel plans in the README);
 * - nothing at all in the client bundle when the flags are off;
 * - no CSP change whatsoever — both scripts and both beacon endpoints are
 *   same-origin and already covered by `'self'`.
 *
 * The queue shim is Vercel's own documented contract: calls made before the
 * script finishes loading are pushed onto `window.vaq` and replayed by the
 * script when it initialises. `track()` in the official package is exactly
 * `window.va("event", { name, data })`.
 *
 * If Vercel Web Analytics is not enabled for the deployment, the script 404s
 * and the queued calls are simply never replayed. Nothing breaks, and no data
 * leaves the browser.
 */
import type { SanitizedAnalyticsEvent } from "./events";

export const VERCEL_WEB_ANALYTICS_SRC = "/_vercel/insights/script.js";
export const VERCEL_SPEED_INSIGHTS_SRC = "/_vercel/speed-insights/script.js";

export interface VercelBeaconWindow {
  va?: (...args: unknown[]) => void;
  vaq?: unknown[][];
}

/**
 * Declared on `Window` so the real browser object satisfies the interface
 * above without a cast, while tests can still pass a plain recording object.
 */
declare global {
  interface Window {
    va?: (...args: unknown[]) => void;
    vaq?: unknown[][];
  }
}

/** Installs the queue shim if the script has not already replaced it. */
export function ensureVercelQueue(target: VercelBeaconWindow): void {
  if (target.va) return;
  target.va = function va(...params: unknown[]) {
    (target.vaq = target.vaq ?? []).push(params);
  };
}

/**
 * Forwards an already-sanitized event.
 *
 * `event.props` is the output of the shared sanitizer — a flat record of
 * bounded strings and small integers. Nothing is added to it here.
 */
export function sendVercelEvent(target: VercelBeaconWindow, event: SanitizedAnalyticsEvent): void {
  target.va?.("event", { name: event.name, data: { ...event.props } });
}
