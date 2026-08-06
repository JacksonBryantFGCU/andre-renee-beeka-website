import { describe, expect, it } from "vitest";

import {
  isHoneypotTriggered,
  isSubmittedTooQuickly,
  MESSAGE_MAX_LENGTH,
  MIN_FORM_COMPLETION_MS,
  NAME_MAX_LENGTH,
  normalizeMessage,
  normalizeSingleLine,
  validateContactRequestBody,
} from "../contact-request";

const valid = {
  name: "Alice Example",
  email: "alice@example.com",
  inquiryType: "press",
  message: "I would like to write about the new record for a magazine.",
  consent: true,
};

function parse(overrides: Record<string, unknown> = {}) {
  return validateContactRequestBody({ ...valid, ...overrides });
}

describe("contact request schema", () => {
  it("accepts a valid submission", () => {
    const result = parse();
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.email).toBe("alice@example.com");
      expect(result.data.inquiryType).toBe("press");
    }
  });

  it("rejects unknown properties outright", () => {
    for (const extra of [
      { to: "attacker@example.com" },
      { from: "attacker@example.com" },
      { replyTo: "attacker@example.com" },
      { subject: "Injected subject" },
      { html: "<script>alert(1)</script>" },
      { attachments: [] },
      { redirectUrl: "https://example.com" },
    ]) {
      expect(parse(extra).ok).toBe(false);
    }
  });

  it("rejects a missing required field", () => {
    const result = validateContactRequestBody({ name: "Alice Example", email: "alice@example.com" });
    expect(result.ok).toBe(false);
  });

  it("rejects an invalid email address", () => {
    for (const email of ["not-an-email", "alice@example", "alice example@test.com", "", "@example.com"]) {
      expect(parse({ email }).ok).toBe(false);
    }
  });

  it("rejects header-injection attempts in the email address", () => {
    for (const email of [
      "alice@example.com\nBcc: attacker@example.com",
      "alice@example.com\r\nSubject: hijacked",
      "alice@example.com, attacker@example.com",
      "Alice <alice@example.com>",
    ]) {
      expect(parse({ email }).ok).toBe(false);
    }
  });

  it("rejects a name that is too short or too long", () => {
    expect(parse({ name: "A" }).ok).toBe(false);
    expect(parse({ name: "A".repeat(NAME_MAX_LENGTH + 1) }).ok).toBe(false);
    expect(parse({ name: "Al" }).ok).toBe(true);
  });

  it("strips CR/LF from the name rather than letting it reach a header", () => {
    const result = parse({ name: "Alice\r\nBcc: attacker@example.com" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.name).not.toMatch(/[\r\n]/);
  });

  it("rejects a message that is too short or too long", () => {
    expect(parse({ message: "hi" }).ok).toBe(false);
    expect(parse({ message: "x".repeat(MESSAGE_MAX_LENGTH + 1) }).ok).toBe(false);
  });

  it("rejects an inquiry type outside the application's own list", () => {
    for (const inquiryType of ["not-a-type", "PRESS", "", "__proto__"]) {
      expect(parse({ inquiryType }).ok).toBe(false);
    }
  });

  it("requires consent to be exactly true", () => {
    expect(parse({ consent: false }).ok).toBe(false);
    expect(parse({ consent: "yes" }).ok).toBe(false);
  });

  it("reports failing field names but never their values", () => {
    const result = validateContactRequestBody({ ...valid, email: "bad", message: "no" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fields).toEqual(expect.arrayContaining(["email", "message"]));
      expect(JSON.stringify(result.fields)).not.toContain("bad");
    }
  });

  it("preserves the visitor's message content and paragraph breaks", () => {
    const message = "First paragraph.\n\nSecond paragraph — with an em dash & an <angle>.";
    const result = parse({ message });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.message).toBe(message);
  });
});

describe("normalization", () => {
  it("collapses whitespace in single-line fields", () => {
    expect(normalizeSingleLine("  Alice   Example \n")).toBe("Alice Example");
  });

  it("normalizes newlines and collapses excess blank lines without rewriting words", () => {
    expect(normalizeMessage("a\r\n\r\n\r\n\r\nb  \r\n")).toBe("a\n\nb");
    expect(normalizeMessage("Keep  internal   spacing.")).toBe("Keep  internal   spacing.");
  });
});

describe("spam signals", () => {
  it("detects a populated honeypot", () => {
    const filled = parse({ companyWebsite: "https://spam.example" });
    expect(filled.ok).toBe(true);
    if (filled.ok) expect(isHoneypotTriggered(filled.data)).toBe(true);

    const empty = parse({ companyWebsite: "" });
    if (empty.ok) expect(isHoneypotTriggered(empty.data)).toBe(false);

    const absent = parse();
    if (absent.ok) expect(isHoneypotTriggered(absent.data)).toBe(false);
  });

  it("detects an implausibly fast submission", () => {
    const now = 1_000_000;
    const fast = parse({ formStartedAt: now - 100 });
    if (fast.ok) expect(isSubmittedTooQuickly(fast.data, now)).toBe(true);

    const human = parse({ formStartedAt: now - MIN_FORM_COMPLETION_MS - 1 });
    if (human.ok) expect(isSubmittedTooQuickly(human.data, now)).toBe(false);
  });

  it("never treats a missing or future timestamp as spam", () => {
    const now = 1_000_000;
    const absent = parse();
    if (absent.ok) expect(isSubmittedTooQuickly(absent.data, now)).toBe(false);

    const future = parse({ formStartedAt: now + 60_000 });
    if (future.ok) expect(isSubmittedTooQuickly(future.data, now)).toBe(false);
  });
});
