import { describe, expect, it } from "vitest";

import { contactFormContent } from "@/data/contact";
import {
  mapSubmissionResponse,
  resolveInquiryType,
  shouldRetainValues,
  validateContactFormValues,
  type ContactErrorCode,
} from "../form-state";

const values = {
  name: "Alice Example",
  email: "alice@example.com",
  inquiryType: "press",
  message: "I would like to write about the new record.",
  consent: true,
};

describe("client-side validation", () => {
  it("accepts a complete form", () => {
    expect(validateContactFormValues(values)).toEqual({});
  });

  it("reports each missing or malformed field", () => {
    const errors = validateContactFormValues({
      name: "",
      email: "nope",
      message: "short",
      inquiryType: "press",
      consent: false,
    });
    expect(Object.keys(errors).sort()).toEqual(["consent", "email", "message", "name"]);
  });

  it("applies the same length bounds the server applies", () => {
    expect(validateContactFormValues({ ...values, name: "A" }).name).toBeDefined();
    expect(validateContactFormValues({ ...values, name: "A".repeat(101) }).name).toBeDefined();
    expect(validateContactFormValues({ ...values, message: "x".repeat(5001) }).message).toBeDefined();
  });

  it("falls back to a valid inquiry type rather than sending one the server rejects", () => {
    expect(resolveInquiryType("press", "general")).toBe("press");
    expect(resolveInquiryType("tampered", "general")).toBe("general");
  });
});

describe("response mapping", () => {
  it("treats only an explicit confirmed 200 as success", () => {
    expect(mapSubmissionResponse(200, { ok: true })).toEqual({ status: "success" });
    expect(mapSubmissionResponse(200, {})).toEqual({ status: "error", code: "unexpected" });
    expect(mapSubmissionResponse(200, null)).toEqual({ status: "error", code: "unexpected" });
  });

  it("maps each server status to a distinct honest outcome", () => {
    expect(mapSubmissionResponse(429, { error: "rateLimited" }).status).toBe("error");
    expect(mapSubmissionResponse(429, {})).toMatchObject({ code: "rateLimited" });
    expect(mapSubmissionResponse(503, {})).toMatchObject({ code: "deliveryUnavailable" });
    expect(mapSubmissionResponse(502, {})).toMatchObject({ code: "deliveryFailed" });
    expect(mapSubmissionResponse(403, { error: "invalidOrigin" })).toMatchObject({ code: "unexpected" });
    expect(mapSubmissionResponse(413, {})).toMatchObject({ code: "unexpected" });
  });

  it("carries recognized invalid field names through, discarding anything else", () => {
    const outcome = mapSubmissionResponse(400, {
      error: "invalidRequest",
      fields: ["email", "message", "companyWebsite", "__proto__"],
    });
    expect(outcome).toEqual({ status: "error", code: "validation", fields: ["email", "message"] });
  });

  it("keeps the entered values on every recoverable failure and clears only on success", () => {
    const codes: ContactErrorCode[] = [
      "validation",
      "rateLimited",
      "deliveryUnavailable",
      "deliveryFailed",
      "network",
      "unexpected",
    ];
    for (const code of codes) {
      expect(shouldRetainValues({ status: "error", code })).toBe(true);
    }
    expect(shouldRetainValues({ status: "success" })).toBe(false);
  });
});

describe("status copy", () => {
  it("has honest copy for every error code", () => {
    const codes: ContactErrorCode[] = [
      "validation",
      "rateLimited",
      "deliveryUnavailable",
      "deliveryFailed",
      "network",
      "unexpected",
    ];
    for (const code of codes) {
      const copy = contactFormContent.status.errors[code];
      expect(copy).toBeTruthy();
      expect(copy.toLowerCase()).not.toContain("sent successfully");
      expect(copy.toLowerCase()).not.toContain("resend");
    }
    expect(contactFormContent.status.errorHeading.toLowerCase()).toContain("not sent");
  });

  it("does not promise a response time", () => {
    const copy = [
      contactFormContent.status.successBody,
      contactFormContent.status.successHeading,
      contactFormContent.privacyNote,
    ].join(" ");
    expect(copy).not.toMatch(/\b(24|48|72)\s*hours?\b/i);
    expect(copy).not.toMatch(/within \d+ (business )?days?/i);
  });
});
