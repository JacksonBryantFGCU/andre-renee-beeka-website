/**
 * The one function application code calls to record an event.
 *
 * ## Contract
 *
 * `trackAnalyticsEvent` **never throws and never returns a failure**. It is
 * called from click handlers that start a Stripe Checkout, submit a contact
 * message, and request a paid download; an analytics fault must be invisible
 * to all three. Every step — the exclusion check, the sanitizer, each
 * provider's dispatch — is individually guarded, and a provider that throws is
 * skipped without affecting the others.
 *
 * With zero providers registered this is a no-op, which is the site's default
 * state and the state every test runs in.
 *
 * ## Dispatchers
 *
 * Providers register themselves from the client boundary as they mount, and
 * unregister on unmount. Nothing is queued: an event fired before a provider
 * registered is dropped rather than replayed later. That is deliberate —
 * holding a payload in memory waiting for a provider that may never arrive is
 * how analytics layers grow a buffer of user data, and the events here are
 * aggregate counters where a handful of lost early clicks costs nothing.
 *
 * ## Route exclusion, twice
 *
 * The client boundary already refuses to mount any provider on an excluded
 * path. This checks again against the live `window.location.pathname` at
 * dispatch time, so a component that outlives a navigation cannot report an
 * event from `/purchase/success`.
 */
import {
  sanitizeAnalyticsEvent,
  type AnalyticsEventMap,
  type AnalyticsEventName,
  type SanitizedAnalyticsEvent,
} from "./events";
import { isAnalyticsExcludedPath } from "./routes";

export type AnalyticsDispatcher = (event: SanitizedAnalyticsEvent) => void;

/** Keyed by provider so a re-mount replaces rather than duplicates. */
const dispatchers = new Map<string, AnalyticsDispatcher>();

/**
 * Adds a provider's dispatcher. Returns the unregister function, so a React
 * effect can `return registerAnalyticsDispatcher(...)` directly.
 */
export function registerAnalyticsDispatcher(
  key: string,
  dispatch: AnalyticsDispatcher,
): () => void {
  dispatchers.set(key, dispatch);
  return () => {
    // Only remove our own registration — a later mount may have replaced it.
    if (dispatchers.get(key) === dispatch) dispatchers.delete(key);
  };
}

/** Test seam, and the reset used when the visitor withdraws consent. */
export function clearAnalyticsDispatchers(): void {
  dispatchers.clear();
}

/** How many providers would currently receive an event. Diagnostics only. */
export function analyticsDispatcherCount(): number {
  return dispatchers.size;
}

function currentPathname(): string {
  if (typeof window === "undefined") return "/";
  try {
    return window.location.pathname;
  } catch {
    return "/";
  }
}

/**
 * Records an approved event.
 *
 * The generic signature is what stops a call site inventing a property: the
 * compiler checks the payload against `AnalyticsEventMap`, and
 * `sanitizeAnalyticsEvent` checks it again at runtime for the paths TypeScript
 * cannot see.
 */
export function trackAnalyticsEvent<K extends AnalyticsEventName>(
  name: K,
  props: AnalyticsEventMap[K],
): void {
  try {
    if (dispatchers.size === 0) return;
    if (isAnalyticsExcludedPath(currentPathname())) return;

    const event = sanitizeAnalyticsEvent(name, props);
    if (!event) return;

    for (const dispatch of [...dispatchers.values()]) {
      try {
        dispatch(event);
      } catch {
        // One provider failing must not stop the others, and must not
        // surface anywhere near the UI that triggered it.
      }
    }
  } catch {
    // Includes the case where `props` is a hostile object whose getters throw.
  }
}
