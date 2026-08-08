/**
 * The closed contract for every custom analytics event this site can send.
 *
 * Six events, a fixed set of properties each, and a validator per property.
 * Nothing else can be dispatched: `sanitizeAnalyticsEvent` is the only way
 * into the provider layer, an unknown event name returns `null`, and an
 * unknown property is dropped rather than forwarded.
 *
 * ## Two independent guards
 *
 * 1. **Schema.** Each event declares exactly which keys it accepts and how
 *    each value must look. A required property that is missing or invalid
 *    rejects the whole event — a half-formed event is worse than no event.
 *
 * 2. **Value shape.** Every string value additionally passes
 *    `isSensitiveValue`, which rejects anything carrying the shape of a
 *    secret or an identifier: Stripe object IDs (`cs_`, `price_`, `prod_`,
 *    `cus_`, …), email addresses, URLs, anything with a `/` (an R2 object key
 *    is `albums/<slug>/…`), file extensions, whitespace (a name or a message),
 *    and anything longer than 64 characters.
 *
 * The second guard is what makes the privacy claim structural. `albumSlug`
 * has an obvious correct value, but the guarantee that a Session ID cannot
 * reach a provider does not rest on every future call site passing the right
 * thing — it rests on `cs_test_…` being unrepresentable in this layer no
 * matter which property it is smuggled into. `__tests__/events.test.ts` proves
 * that for session IDs, object keys, emails, message bodies, and signed URLs.
 *
 * ## What is deliberately absent
 *
 * - No `track_selection_changed`. It was offered as optional; a checkbox is
 *   toggled many times per visit and the resulting event stream would answer
 *   no question `track_checkout_started` does not already answer better.
 * - No revenue, amount, currency, quantity, `items[]`, or transaction ID. GA4
 *   ecommerce is explicitly deferred — see the README.
 * - No track *title* anywhere. `audio_preview_started` carries the track ID
 *   because the brief approved it; the title would add nothing and is higher
 *   cardinality.
 */
import { CONTACT_INQUIRY_TYPE_IDS } from "@/contact/inquiry-types";
import { STREAMING_SERVICES, type StreamingService } from "./streaming-service";

export const ANALYTICS_EVENT_NAMES = [
  "audio_preview_started",
  "album_checkout_started",
  "track_checkout_started",
  "contact_form_sent",
  "paid_download_requested",
  "outbound_streaming_clicked",
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENT_NAMES)[number];

export type PurchaseType = "album" | "track";

/** The typed payload each event accepts. Call sites are checked against this. */
export interface AnalyticsEventMap {
  /** A preview actually started playing. Never fired for a failed play. */
  audio_preview_started: { albumSlug: string; trackId: string };
  /** The visitor pressed the full-album buy action. */
  album_checkout_started: { albumSlug: string };
  /** The visitor pressed the buy action for a track selection. */
  track_checkout_started: { albumSlug: string; selectedTrackCount: number };
  /** The server confirmed a contact message was delivered. */
  contact_form_sent: { inquiryType: string };
  /** A verified purchaser asked for a paid download link. */
  paid_download_requested: { purchaseType: PurchaseType };
  /** A published streaming link was clicked. */
  outbound_streaming_clicked: { service: StreamingService };
}

export type AnalyticsEventProps = Record<string, string | number>;

export interface SanitizedAnalyticsEvent {
  name: AnalyticsEventName;
  props: AnalyticsEventProps;
}

/* -------------------------------------------------------------------------- */
/* Value guards                                                               */
/* -------------------------------------------------------------------------- */

/** Stripe object ID prefixes. Not exhaustive by design — the `/` and length rules catch the rest. */
const STRIPE_ID_PREFIX = /^(cs|price|prod|pi|ch|sub|cus|seti|acct|evt|in|re|txn|whsec|sk|pk)_/i;

/**
 * Rejects any string that carries the shape of something that must never be
 * transmitted. Applied to every string value of every event, including
 * properties whose legitimate values could never look like this — the point is
 * that a mistake at a call site fails closed.
 */
export function isSensitiveValue(value: string): boolean {
  if (value.length === 0 || value.length > 64) return true;
  if (/\s/.test(value)) return true; // a name, a sentence, a message body
  if (STRIPE_ID_PREFIX.test(value)) return true;
  if (value.includes("@")) return true; // email address
  if (value.includes("/") || value.includes("\\")) return true; // object key, path, URL
  if (value.includes("://") || value.includes("?") || value.includes("#")) return true;
  if (/\.[a-z0-9]{2,5}$/i.test(value)) return true; // filename, hostname
  return false;
}

/** A low-cardinality token: letters, digits, `-` and `_`, nothing else. */
function isSafeToken(value: unknown, maxLength = 64): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= maxLength &&
    /^[A-Za-z0-9_-]+$/.test(value) &&
    !isSensitiveValue(value)
  );
}

/** A bounded, non-negative integer. Rejects floats, NaN, and absurd counts. */
function isBoundedCount(value: unknown, max = 200): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
}

function isOneOf(allowed: readonly string[]) {
  return (value: unknown): value is string => typeof value === "string" && allowed.includes(value);
}

/* -------------------------------------------------------------------------- */
/* Schema                                                                     */
/* -------------------------------------------------------------------------- */

type PropertyValidator = (value: unknown) => value is string | number;

interface EventSchema {
  /** Every property this event accepts. Anything not listed here is dropped. */
  properties: Record<string, PropertyValidator>;
}

const isSlug = ((value: unknown) => isSafeToken(value, 64)) as PropertyValidator;
const isTrackId = ((value: unknown) => isSafeToken(value, 64)) as PropertyValidator;

export const ANALYTICS_EVENT_SCHEMA: Record<AnalyticsEventName, EventSchema> = {
  audio_preview_started: {
    properties: { albumSlug: isSlug, trackId: isTrackId },
  },
  album_checkout_started: {
    properties: { albumSlug: isSlug },
  },
  track_checkout_started: {
    properties: {
      albumSlug: isSlug,
      selectedTrackCount: ((value: unknown) => isBoundedCount(value)) as PropertyValidator,
    },
  },
  contact_form_sent: {
    properties: { inquiryType: isOneOf(CONTACT_INQUIRY_TYPE_IDS) as PropertyValidator },
  },
  paid_download_requested: {
    properties: { purchaseType: isOneOf(["album", "track"]) as PropertyValidator },
  },
  outbound_streaming_clicked: {
    properties: { service: isOneOf(STREAMING_SERVICES) as PropertyValidator },
  },
};

export function isAnalyticsEventName(value: unknown): value is AnalyticsEventName {
  return typeof value === "string" && (ANALYTICS_EVENT_NAMES as readonly string[]).includes(value);
}

/**
 * The single gate into the provider layer.
 *
 * Returns a sanitized event, or `null` when the event may not be sent. Never
 * throws: a call site that passes nonsense gets silent inaction, not a broken
 * purchase button.
 *
 * Rejects (returns `null`) when: the name is unknown; a declared property is
 * missing; or a declared property's value fails its validator. Drops (keeps
 * the event, discards the key) any property the schema does not declare.
 */
export function sanitizeAnalyticsEvent(
  name: unknown,
  props: unknown,
): SanitizedAnalyticsEvent | null {
  if (!isAnalyticsEventName(name)) return null;

  const schema = ANALYTICS_EVENT_SCHEMA[name];
  const input: Record<string, unknown> =
    props && typeof props === "object" && !Array.isArray(props)
      ? (props as Record<string, unknown>)
      : {};

  const sanitized: AnalyticsEventProps = {};

  for (const [key, validate] of Object.entries(schema.properties)) {
    const value = input[key];
    if (!validate(value)) return null;
    sanitized[key] = value;
  }

  return { name, props: sanitized };
}

/**
 * Typed entry point used by application code. Keeps call sites honest at
 * compile time; `sanitizeAnalyticsEvent` keeps them honest at runtime.
 */
export type TrackableEvent = {
  [K in AnalyticsEventName]: { name: K; props: AnalyticsEventMap[K] };
}[AnalyticsEventName];
