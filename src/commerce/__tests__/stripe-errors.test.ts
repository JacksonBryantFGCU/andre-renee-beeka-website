import Stripe from "stripe";
import { describe, expect, it } from "vitest";
import { classifyStripeError } from "../stripe-errors";

describe("classifyStripeError", () => {
  it("classifies a connection error as transient", () => {
    const error = new Stripe.errors.StripeConnectionError({ message: "network down" });
    expect(classifyStripeError(error)).toBe("transient");
  });

  it("classifies an API error as transient", () => {
    const error = new Stripe.errors.StripeAPIError({ message: "internal error", type: "api_error" });
    expect(classifyStripeError(error)).toBe("transient");
  });

  it("classifies a rate-limit error as transient", () => {
    const error = new Stripe.errors.StripeRateLimitError({ message: "too many requests", type: "rate_limit_error" });
    expect(classifyStripeError(error)).toBe("transient");
  });

  it("classifies an invalid-request error distinctly", () => {
    const error = new Stripe.errors.StripeInvalidRequestError({
      message: "no such session",
      type: "invalid_request_error",
    });
    expect(classifyStripeError(error)).toBe("invalidRequest");
  });

  it("classifies a non-Stripe error as unknown", () => {
    expect(classifyStripeError(new Error("boom"))).toBe("unknown");
    expect(classifyStripeError("not even an error")).toBe("unknown");
  });
});
