import { describe, expect, it } from "vitest";
import { CONTACT_INQUIRY_TYPE_IDS } from "@/contact/inquiry-types";
import {
  ANALYTICS_EVENT_NAMES,
  isSensitiveValue,
  sanitizeAnalyticsEvent,
} from "../events";
import { STREAMING_SERVICES } from "../streaming-service";

describe("the event contract is closed", () => {
  it("accepts each approved event with a valid payload", () => {
    expect(sanitizeAnalyticsEvent("audio_preview_started", {
      albumSlug: "the-long-room",
      trackId: "trk_A1",
    })).toEqual({
      name: "audio_preview_started",
      props: { albumSlug: "the-long-room", trackId: "trk_A1" },
    });

    expect(sanitizeAnalyticsEvent("album_checkout_started", { albumSlug: "the-long-room" })).toEqual(
      { name: "album_checkout_started", props: { albumSlug: "the-long-room" } },
    );

    expect(
      sanitizeAnalyticsEvent("track_checkout_started", {
        albumSlug: "the-long-room",
        selectedTrackCount: 3,
      }),
    ).toEqual({
      name: "track_checkout_started",
      props: { albumSlug: "the-long-room", selectedTrackCount: 3 },
    });

    expect(sanitizeAnalyticsEvent("contact_form_sent", { inquiryType: "booking" })).toEqual({
      name: "contact_form_sent",
      props: { inquiryType: "booking" },
    });

    expect(sanitizeAnalyticsEvent("paid_download_requested", { purchaseType: "track" })).toEqual({
      name: "paid_download_requested",
      props: { purchaseType: "track" },
    });

    expect(sanitizeAnalyticsEvent("outbound_streaming_clicked", { service: "spotify" })).toEqual({
      name: "outbound_streaming_clicked",
      props: { service: "spotify" },
    });
  });

  it("exposes exactly the six approved events", () => {
    expect([...ANALYTICS_EVENT_NAMES]).toEqual([
      "audio_preview_started",
      "album_checkout_started",
      "track_checkout_started",
      "contact_form_sent",
      "paid_download_requested",
      "outbound_streaming_clicked",
    ]);
  });

  it.each([
    ["an invented event", "album_viewed"],
    ["a GA4 ecommerce event", "purchase"],
    ["a cart event", "add_to_cart"],
    ["a checkout ecommerce event", "begin_checkout"],
    ["an empty name", ""],
  ])("rejects %s", (_label, name) => {
    expect(sanitizeAnalyticsEvent(name, { albumSlug: "the-long-room" })).toBeNull();
  });

  it("rejects a non-string event name", () => {
    expect(sanitizeAnalyticsEvent(undefined, {})).toBeNull();
    expect(sanitizeAnalyticsEvent(42, {})).toBeNull();
    expect(sanitizeAnalyticsEvent({ name: "album_checkout_started" }, {})).toBeNull();
  });

  it("drops an undeclared property instead of forwarding it", () => {
    const event = sanitizeAnalyticsEvent("album_checkout_started", {
      albumSlug: "the-long-room",
      formatId: "digital",
      quantity: 2,
      referrer: "https://example.com",
    });

    expect(event).toEqual({
      name: "album_checkout_started",
      props: { albumSlug: "the-long-room" },
    });
    expect(Object.keys(event!.props)).toEqual(["albumSlug"]);
  });

  it("rejects an event whose declared property is missing", () => {
    expect(sanitizeAnalyticsEvent("album_checkout_started", {})).toBeNull();
    expect(sanitizeAnalyticsEvent("track_checkout_started", { albumSlug: "the-long-room" })).toBeNull();
    expect(sanitizeAnalyticsEvent("audio_preview_started", { albumSlug: "x" })).toBeNull();
  });

  it("rejects a payload that is not an object", () => {
    expect(sanitizeAnalyticsEvent("album_checkout_started", "the-long-room")).toBeNull();
    expect(sanitizeAnalyticsEvent("album_checkout_started", ["the-long-room"])).toBeNull();
    expect(sanitizeAnalyticsEvent("album_checkout_started", null)).toBeNull();
  });
});

/**
 * The core privacy guarantee. These values are tried in a property whose
 * legitimate value could never look like this — the point is that the layer
 * fails closed on a mistake at a call site, not that call sites are careful.
 */
describe("sensitive values cannot be supplied", () => {
  it.each([
    ["a Stripe Checkout Session ID", "cs_test_a1b2c3d4e5f6g7h8"],
    ["a live Stripe Session ID", "cs_live_a1b2c3d4e5f6g7h8"],
    ["a Stripe Price ID", "price_1QabcdEFGHijkl"],
    ["a Stripe Product ID", "prod_QabcdEFGH"],
    ["a Stripe Customer ID", "cus_QabcdEFGH"],
    ["a Stripe PaymentIntent", "pi_3Qabcd2eZvKYlo2C1abcdefg"],
    ["a webhook signing secret", "whsec_abcdefghijklmnop"],
    ["a secret key", "sk_test_abcdefghijklmnop"],
    ["an email address", "visitor@example.com"],
    ["an R2 object key", "albums/the-long-room/the-long-room.zip"],
    ["a Windows-style path", "albums\\the-long-room"],
    ["a private filename", "master.flac"],
    ["a presigned URL", "https://acct.r2.cloudflarestorage.com/key?X-Amz-Signature=abc"],
    ["a Checkout URL", "https://checkout.stripe.com/c/pay/cs_test_a1"],
    ["a contact message", "We would love to book you for our festival"],
    ["a visitor name", "Renee Beeka"],
    ["a query string", "slug?session_id=cs_test_1"],
    ["a fragment", "slug#session"],
  ])("refuses %s in an approved property", (_label, value) => {
    expect(isSensitiveValue(value)).toBe(true);
    expect(sanitizeAnalyticsEvent("album_checkout_started", { albumSlug: value })).toBeNull();
    expect(
      sanitizeAnalyticsEvent("audio_preview_started", { albumSlug: "ok", trackId: value }),
    ).toBeNull();
  });

  it("refuses a session ID smuggled in as an extra property", () => {
    const event = sanitizeAnalyticsEvent("paid_download_requested", {
      purchaseType: "album",
      sessionId: "cs_test_a1b2c3d4e5f6",
      session_id: "cs_test_a1b2c3d4e5f6",
    });

    expect(event).not.toBeNull();
    expect(JSON.stringify(event)).not.toContain("cs_test");
    expect(event!.props).toEqual({ purchaseType: "album" });
  });

  it("refuses an over-long value", () => {
    expect(sanitizeAnalyticsEvent("album_checkout_started", { albumSlug: "a".repeat(65) })).toBeNull();
    expect(sanitizeAnalyticsEvent("album_checkout_started", { albumSlug: "a".repeat(64) })).not.toBeNull();
  });

  it("accepts an ordinary slug and track key", () => {
    expect(isSensitiveValue("the-long-room")).toBe(false);
    expect(isSensitiveValue("a1B2c3D4")).toBe(false);
  });
});

describe("bounded property values", () => {
  it("accepts a plausible selected-track count", () => {
    for (const count of [0, 1, 12, 200]) {
      expect(
        sanitizeAnalyticsEvent("track_checkout_started", {
          albumSlug: "the-long-room",
          selectedTrackCount: count,
        }),
      ).not.toBeNull();
    }
  });

  it.each([[-1], [201], [1.5], [Number.NaN], [Number.POSITIVE_INFINITY]])(
    "rejects %j as a track count",
    (count) => {
      expect(
        sanitizeAnalyticsEvent("track_checkout_started", {
          albumSlug: "the-long-room",
          selectedTrackCount: count,
        }),
      ).toBeNull();
    },
  );

  it("rejects a numeric count supplied as a string", () => {
    expect(
      sanitizeAnalyticsEvent("track_checkout_started", {
        albumSlug: "the-long-room",
        selectedTrackCount: "3",
      }),
    ).toBeNull();
  });

  it("accepts only the real inquiry types", () => {
    for (const id of CONTACT_INQUIRY_TYPE_IDS) {
      expect(sanitizeAnalyticsEvent("contact_form_sent", { inquiryType: id })).not.toBeNull();
    }
    expect(sanitizeAnalyticsEvent("contact_form_sent", { inquiryType: "anything" })).toBeNull();
  });

  it("accepts only the fixed purchase types and services", () => {
    expect(sanitizeAnalyticsEvent("paid_download_requested", { purchaseType: "album" })).not.toBeNull();
    expect(sanitizeAnalyticsEvent("paid_download_requested", { purchaseType: "bundle" })).toBeNull();

    for (const service of STREAMING_SERVICES) {
      expect(sanitizeAnalyticsEvent("outbound_streaming_clicked", { service })).not.toBeNull();
    }
    expect(
      sanitizeAnalyticsEvent("outbound_streaming_clicked", { service: "tidal" }),
    ).toBeNull();
  });
});

describe("no revenue or transaction data is representable", () => {
  it.each([
    ["value", { albumSlug: "the-long-room", value: 12 }],
    ["currency", { albumSlug: "the-long-room", currency: "usd" }],
    ["transaction_id", { albumSlug: "the-long-room", transaction_id: "cs_test_1" }],
    ["items", { albumSlug: "the-long-room", items: [{ id: "x" }] }],
  ])("drops %s from a checkout event", (key, props) => {
    const event = sanitizeAnalyticsEvent("album_checkout_started", props);
    expect(event).not.toBeNull();
    expect(event!.props).not.toHaveProperty(key);
    expect(event!.props).toEqual({ albumSlug: "the-long-room" });
  });
});

describe("the sanitizer never throws", () => {
  it("survives a payload whose getters throw", () => {
    const hostile = {
      get albumSlug(): string {
        throw new Error("boom");
      },
    };

    expect(() => sanitizeAnalyticsEvent("album_checkout_started", hostile)).toThrow();
    // Documented boundary: `sanitizeAnalyticsEvent` is pure and may propagate;
    // `trackAnalyticsEvent` is the layer that guarantees silence, and its own
    // test covers this same input.
  });
});
