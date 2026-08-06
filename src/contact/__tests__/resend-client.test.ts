import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The provider is mocked at its network boundary only — the `resend` SDK
 * itself. Everything in `resend-client.ts` (configuration reading, From/To/
 * Reply-To construction, failure categorization) is the real implementation.
 * No test in this repository sends a real email.
 */
const { sendMock } = vi.hoisted(() => ({ sendMock: vi.fn() }));

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: sendMock };
    constructor(public apiKey: string) {}
  },
}));

import { composeContactEmail } from "../email-template";
import { __resetContactClientForTests, sendContactEmail } from "../resend-client";

const email = composeContactEmail({
  name: "Alice Example",
  email: "alice@example.com",
  inquiryType: "press",
  message: "A message long enough to be valid.",
  submittedAt: new Date("2026-08-06T12:00:00.000Z"),
  requestId: "req-1",
});

function configure(overrides: Record<string, string> = {}) {
  const values: Record<string, string> = {
    RESEND_API_KEY: "re_abcdef0123456789",
    CONTACT_TO_EMAIL: "band@example.com",
    CONTACT_FROM_EMAIL: "site@example.com",
    ...overrides,
  };
  for (const [name, value] of Object.entries(values)) vi.stubEnv(name, value);
}

beforeEach(() => {
  sendMock.mockReset();
  __resetContactClientForTests();
  vi.unstubAllEnvs();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sendContactEmail", () => {
  it("sends to the configured recipient from the configured sender", async () => {
    configure({ CONTACT_FROM_NAME: "Beeka website" });
    sendMock.mockResolvedValue({ data: { id: "email-1" }, error: null });

    const result = await sendContactEmail(email, "alice@example.com");

    expect(result).toEqual({ ok: true });
    expect(sendMock).toHaveBeenCalledTimes(1);
    const payload = sendMock.mock.calls[0][0];
    expect(payload.to).toEqual(["band@example.com"]);
    expect(payload.from).toBe('"Beeka website" <site@example.com>');
    expect(payload.replyTo).toBe("alice@example.com");
    expect(payload.subject).toBe("Beeka website inquiry — Press");
    expect(payload.text).toContain("A message long enough to be valid.");
  });

  it("omits the display name when none is configured", async () => {
    configure();
    sendMock.mockResolvedValue({ data: { id: "email-1" }, error: null });

    await sendContactEmail(email, "alice@example.com");
    expect(sendMock.mock.calls[0][0].from).toBe("site@example.com");
  });

  it("does not call the provider at all when delivery is unconfigured", async () => {
    const result = await sendContactEmail(email, "alice@example.com");
    expect(result).toEqual({ ok: false, failure: "unconfigured" });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("refuses a Reply-To that could carry an injected header", async () => {
    configure();
    const result = await sendContactEmail(email, "alice@example.com\nBcc: attacker@example.com");
    expect(result).toEqual({ ok: false, failure: "providerRejected" });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("reports a provider rejection without leaking the provider's response", async () => {
    configure();
    sendMock.mockResolvedValue({
      data: null,
      error: { name: "validation_error", message: "The domain example.com is not verified" },
    });

    const result = await sendContactEmail(email, "alice@example.com");
    expect(result).toEqual({ ok: false, failure: "providerRejected" });
    expect(JSON.stringify(result)).not.toContain("not verified");
  });

  it("reports a transport failure without leaking the thrown error", async () => {
    configure();
    sendMock.mockRejectedValue(new Error("getaddrinfo ENOTFOUND api.resend.com"));

    const result = await sendContactEmail(email, "alice@example.com");
    expect(result).toEqual({ ok: false, failure: "providerUnavailable" });
    expect(JSON.stringify(result)).not.toContain("ENOTFOUND");
  });

  it("gives up on a provider that never answers", async () => {
    vi.useFakeTimers();
    configure();
    sendMock.mockReturnValue(new Promise(() => {}));

    const pending = sendContactEmail(email, "alice@example.com");
    await vi.advanceTimersByTimeAsync(11_000);

    await expect(pending).resolves.toEqual({ ok: false, failure: "providerUnavailable" });
    vi.useRealTimers();
  });
});
