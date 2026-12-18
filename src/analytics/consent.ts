/**
 * The visitor's analytics preference.
 *
 * ## This is technical privacy support, not legal advice
 *
 * Nothing here establishes that the site complies with GDPR, ePrivacy, CCPA,
 * or any other regime. It gives the visitor a real, working choice and makes
 * GA4 respect it. Whether that choice is sufficient, and whether it must be
 * obtained before other providers run, is a question for the site's owners and
 * their counsel — see the README.
 *
 * ## Three states
 *
 * - `unset` — no choice made yet. GA4 does not load.
 * - `allowed` — GA4 may load and may set its own storage.
 * - `essential` — GA4 must not load. The site behaves identically.
 *
 * `unset` and `essential` are treated the same by every provider. They are
 * kept distinct only so the banner knows whether it has already been answered;
 * declining is a *decision*, not an absence of one, and re-prompting someone
 * who declined would be a dark pattern.
 *
 * ## What is stored
 *
 * One `localStorage` key holding one of two literal strings. No visitor
 * identifier, no timestamp, no session ID, nothing that could distinguish one
 * visitor from another. `localStorage` rather than a cookie so the value is
 * never transmitted to the server on any request — it is a browser-local UI
 * preference and the server has no business seeing it.
 *
 * Every access is wrapped: Safari private mode and blocked third-party storage
 * both throw on `localStorage` access, and an analytics preference must never
 * be the thing that breaks a page.
 *
 * ## Which providers this gates
 *
 * Only GA4. Cloudflare Web Analytics sets no cookie, writes no storage, and
 * builds no cross-site identifier — its beacon is a cookieless aggregate
 * counter — so it runs independently. Vercel's providers likewise run on
 * their own documented model rather than being folded behind Google's consent
 * state. Both decisions are recorded in the README so they can be revisited
 * as advice rather than rediscovered as behaviour.
 */

export type AnalyticsConsentState = "unset" | "allowed" | "essential";

/** The one key this application writes. Namespaced so it cannot collide. */
export const ANALYTICS_CONSENT_STORAGE_KEY = "beeka.analytics-consent";

/** Only these two are ever persisted; `unset` is the absence of a value. */
export type StoredAnalyticsConsent = Exclude<AnalyticsConsentState, "unset">;

/** Whether GA4 may run. The only question the rest of the code asks. */
export function isAnalyticsAllowed(state: AnalyticsConsentState): boolean {
  return state === "allowed";
}

/** Parses a stored value. Anything unrecognised is treated as no choice made. */
export function parseConsentValue(raw: string | null | undefined): AnalyticsConsentState {
  if (raw === "allowed") return "allowed";
  if (raw === "essential") return "essential";
  return "unset";
}

/* -------------------------------------------------------------------------- */
/* Store                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * A tiny external store, in the same shape as the audio engine's, so
 * components can subscribe with `useSyncExternalStore`. The consent banner and
 * the footer's "Analytics preferences" button live in different subtrees and
 * have to agree; a shared store is simpler than lifting state to the root
 * layout, which is a Server Component and cannot hold it.
 */
interface ConsentSnapshot {
  state: AnalyticsConsentState;
  /** Whether the visitor has explicitly reopened their preferences. */
  preferencesOpen: boolean;
}

const SERVER_SNAPSHOT: ConsentSnapshot = { state: "unset", preferencesOpen: false };

let snapshot: ConsentSnapshot = SERVER_SNAPSHOT;
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of [...listeners]) listener();
}

function set(patch: Partial<ConsentSnapshot>) {
  const next = { ...snapshot, ...patch };
  if (next.state === snapshot.state && next.preferencesOpen === snapshot.preferencesOpen) return;
  snapshot = next;
  emit();
}

/** Reads the persisted preference. Returns `unset` when storage is unavailable. */
export function readStoredConsent(): AnalyticsConsentState {
  if (typeof window === "undefined") return "unset";
  try {
    return parseConsentValue(window.localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY));
  } catch {
    return "unset";
  }
}

/**
 * Loads the persisted preference into the store. Called once from the client
 * boundary on mount — the server snapshot is always `unset`, so this is what
 * makes the first client render agree with what the visitor chose last time.
 */
export function hydrateAnalyticsConsent(): void {
  if (hydrated) return;
  hydrated = true;
  const stored = readStoredConsent();
  if (stored !== snapshot.state) set({ state: stored });
}

/**
 * Records a choice and closes the preferences surface.
 *
 * No analytics event is emitted for either choice — least of all for
 * declining, which would be exactly the thing the visitor just asked us not to
 * do.
 */
export function setAnalyticsConsent(state: StoredAnalyticsConsent): void {
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, state);
  } catch {
    // Storage unavailable. The choice still applies for this page's lifetime;
    // it simply will not survive a reload. Failing loudly here would help
    // nobody.
  }
  set({ state, preferencesOpen: false });
}

/** Reopens the preference surface — the footer control. */
export function openAnalyticsPreferences(): void {
  set({ preferencesOpen: true });
}

export function closeAnalyticsPreferences(): void {
  set({ preferencesOpen: false });
}

export function subscribeToAnalyticsConsent(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAnalyticsConsentSnapshot(): ConsentSnapshot {
  return snapshot;
}

export function getServerAnalyticsConsentSnapshot(): ConsentSnapshot {
  return SERVER_SNAPSHOT;
}

/** Test seam. Never called by application code. */
export function resetAnalyticsConsentForTests(): void {
  snapshot = SERVER_SNAPSHOT;
  hydrated = false;
  listeners.clear();
}
