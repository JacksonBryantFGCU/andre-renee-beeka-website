import { afterEach, describe, expect, it, vi } from "vitest";

import { describeContactEnv, isContactDeliveryConfigured, readContactEmailEnv } from "../env";
import { isValidEmailAddress, isHeaderSafe, maskEmail } from "../validation";

const KEY = "re_abcdef0123456789";

function configure(overrides: Record<string, string> = {}) {
  const values: Record<string, string> = {
    RESEND_API_KEY: KEY,
    CONTACT_TO_EMAIL: "band@example.com",
    CONTACT_FROM_EMAIL: "site@example.com",
    ...overrides,
  };
  for (const [name, value] of Object.entries(values)) vi.stubEnv(name, value);
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("contact environment", () => {
  it("reads a complete configuration", () => {
    configure({ CONTACT_FROM_NAME: "Beeka website" });
    const env = readContactEmailEnv();
    expect(env).toEqual({
      apiKey: KEY,
      toEmail: "band@example.com",
      fromEmail: "site@example.com",
      fromName: "Beeka website",
    });
    expect(isContactDeliveryConfigured()).toBe(true);
  });

  it("returns null when any required variable is missing", () => {
    for (const missing of ["RESEND_API_KEY", "CONTACT_TO_EMAIL", "CONTACT_FROM_EMAIL"]) {
      vi.unstubAllEnvs();
      configure({ [missing]: "" });
      expect(readContactEmailEnv()).toBeNull();
      expect(isContactDeliveryConfigured()).toBe(false);
    }
  });

  it("rejects a malformed API key shape", () => {
    configure({ RESEND_API_KEY: "sk_live_not_a_resend_key" });
    expect(readContactEmailEnv()).toBeNull();
  });

  it("rejects addresses that could carry an injected header", () => {
    configure({ CONTACT_TO_EMAIL: "band@example.com\nBcc: attacker@example.com" });
    expect(readContactEmailEnv()).toBeNull();

    vi.unstubAllEnvs();
    configure({ CONTACT_FROM_EMAIL: "site@example.com, attacker@example.com" });
    expect(readContactEmailEnv()).toBeNull();
  });

  it("drops an unsafe display name rather than failing delivery", () => {
    configure({ CONTACT_FROM_NAME: 'Beeka" <attacker@example.com>' });
    expect(readContactEmailEnv()?.fromName).toBeNull();
  });

  it("reports per-variable state without revealing any value", () => {
    configure({ CONTACT_TO_EMAIL: "not-an-email" });
    const report = describeContactEnv();
    expect(report.apiKeyPresent).toBe(true);
    expect(report.apiKeyShapeValid).toBe(true);
    expect(report.toEmailPresent).toBe(true);
    expect(report.toEmailShapeValid).toBe(false);
    expect(JSON.stringify(report)).not.toContain(KEY);
    expect(JSON.stringify(report)).not.toContain("example.com");
  });
});

describe("email validation and masking", () => {
  it("accepts ordinary addresses and rejects header-unsafe ones", () => {
    expect(isValidEmailAddress("alice.smith+tag@sub.example.co.uk")).toBe(true);
    expect(isValidEmailAddress("alice@example.com\r\n")).toBe(false);
    expect(isHeaderSafe("Subject line")).toBe(true);
    expect(isHeaderSafe("Subject\nBcc: x@y.com")).toBe(false);
  });

  it("masks the local part of an address for logging", () => {
    expect(maskEmail("alice@example.com")).toBe("a…e@example.com");
    expect(maskEmail("ab@example.com")).toBe("…@example.com");
  });
});
