import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The provider is mocked at its network boundary (`resend`) and nowhere
 * else, so the route, the schema, the origin/size/rate-limit checks, the
 * email composition, and the send wrapper are all the real implementations.
 * No test here sends a real email.
 */
const { sendMock } = vi.hoisted(() => ({ sendMock: vi.fn() }));

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: sendMock };
    constructor(public apiKey: string) {}
  },
}));

import { __resetContactClientForTests } from "@/contact/resend-client";
import { __resetRateLimitsForTests } from "@/server/rate-limit";
import { POST } from "../route";

const ALLOWED_ORIGIN = "http://localhost:3000";

const validBody = {
  name: "Alice Example",
  email: "alice@example.com",
  inquiryType: "press",
  message: "I would like to write about the new record for a magazine.",
  consent: true,
};

function request(options: {
  body?: unknown;
  rawBody?: string;
  contentType?: string | null;
  origin?: string | null;
  contentLengthOverride?: string;
  ip?: string;
} = {}) {
  const headers = new Headers();
  if (options.contentType !== null) {
    headers.set("content-type", options.contentType ?? "application/json");
  }
  if (options.origin !== null) {
    headers.set("origin", options.origin ?? ALLOWED_ORIGIN);
  }
  if (options.contentLengthOverride) {
    headers.set("content-length", options.contentLengthOverride);
  }
  headers.set("x-forwarded-for", options.ip ?? "203.0.113.10");

  return new NextRequest("http://localhost:3000/api/contact", {
    method: "POST",
    headers,
    body: options.rawBody ?? JSON.stringify(options.body ?? validBody),
  });
}

function configureDelivery() {
  vi.stubEnv("RESEND_API_KEY", "re_abcdef0123456789");
  vi.stubEnv("CONTACT_TO_EMAIL", "band@example.com");
  vi.stubEnv("CONTACT_FROM_EMAIL", "site@example.com");
}

beforeEach(() => {
  sendMock.mockReset();
  sendMock.mockResolvedValue({ data: { id: "email-1" }, error: null });
  __resetContactClientForTests();
  __resetRateLimitsForTests();
  vi.unstubAllEnvs();
  vi.stubEnv("NODE_ENV", "test");
  configureDelivery();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/contact — request handling", () => {
  it("accepts a valid submission and sends exactly one email", async () => {
    const response = await POST(request());

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
    expect(sendMock).toHaveBeenCalledTimes(1);
  });

  it("sets Cache-Control: no-store on success and on failure", async () => {
    const ok = await POST(request());
    expect(ok.headers.get("cache-control")).toBe("no-store");

    const bad = await POST(request({ body: { name: "x" } }));
    expect(bad.headers.get("cache-control")).toBe("no-store");
  });

  it("rejects malformed JSON", async () => {
    const response = await POST(request({ rawBody: "{not valid json" }));
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "invalidJson" });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("rejects the wrong content type", async () => {
    const response = await POST(request({ contentType: "text/plain" }));
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "invalidContentType" });
  });

  it("rejects a missing field, an unknown field, and an invalid enum", async () => {
    const bodies = [
      { ...validBody, name: undefined },
      { ...validBody, to: "attacker@example.com" },
      { ...validBody, inquiryType: "not-a-type" },
      { ...validBody, email: "alice@example.com\nBcc: attacker@example.com" },
      { ...validBody, message: "short" },
      { ...validBody, consent: false },
    ];

    for (const [index, body] of bodies.entries()) {
      // A distinct client per case: an invalid request deliberately consumes
      // rate-limit budget (the limiter runs before validation, so junk cannot
      // be sent for free), which would otherwise trip partway through.
      const response = await POST(request({ body, ip: `198.51.100.${index + 1}` }));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe("invalidRequest");
    }
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("rejects a foreign origin and a missing origin", async () => {
    const foreign = await POST(request({ origin: "https://evil.example" }));
    expect(foreign.status).toBe(403);
    await expect(foreign.json()).resolves.toEqual({ error: "invalidOrigin" });

    const missing = await POST(request({ origin: null }));
    expect(missing.status).toBe(403);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("rejects an oversized body before parsing it", async () => {
    const response = await POST(request({ contentLengthOverride: String(64 * 1024) }));
    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toEqual({ error: "bodyTooLarge" });
    expect(sendMock).not.toHaveBeenCalled();
  });
});

describe("POST /api/contact — spam controls", () => {
  it("silently discards a submission with the honeypot filled in", async () => {
    const response = await POST(
      request({ body: { ...validBody, companyWebsite: "https://spam.example" } }),
    );

    // Indistinguishable from success to the caller — and nothing was sent.
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("silently discards an implausibly fast submission", async () => {
    const response = await POST(request({ body: { ...validBody, formStartedAt: Date.now() } }));
    expect(response.status).toBe(200);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("accepts a submission that took a human amount of time", async () => {
    const response = await POST(
      request({ body: { ...validBody, formStartedAt: Date.now() - 30_000 } }),
    );
    expect(response.status).toBe(200);
    expect(sendMock).toHaveBeenCalledTimes(1);
  });
});

describe("POST /api/contact — rate limiting", () => {
  it("allows five submissions per client, then answers 429 with Retry-After", async () => {
    for (let i = 0; i < 5; i += 1) {
      expect((await POST(request())).status).toBe(200);
    }

    const limited = await POST(request());
    expect(limited.status).toBe(429);
    expect((await limited.json()).error).toBe("rateLimited");
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(sendMock).toHaveBeenCalledTimes(5);
  });

  it("counts each client separately and resets after the window", async () => {
    for (let i = 0; i < 5; i += 1) await POST(request({ ip: "203.0.113.10" }));
    expect((await POST(request({ ip: "203.0.113.10" }))).status).toBe(429);
    expect((await POST(request({ ip: "198.51.100.7" }))).status).toBe(200);

    __resetRateLimitsForTests();
    expect((await POST(request({ ip: "203.0.113.10" }))).status).toBe(200);
  });

  it("does not consume the checkout or download budget", async () => {
    const { CHECKOUT_RATE_LIMIT, checkRateLimit, getClientIdentifier } = await import(
      "@/commerce/rate-limit"
    );
    for (let i = 0; i < 5; i += 1) await POST(request());

    const key = getClientIdentifier(request(), "checkout");
    expect(checkRateLimit(key, CHECKOUT_RATE_LIMIT).allowed).toBe(true);
  });
});

describe("POST /api/contact — delivery outcomes", () => {
  it("answers 503 when delivery is unconfigured, without claiming a send", async () => {
    vi.stubEnv("RESEND_API_KEY", "");

    const response = await POST(request());
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({ error: "deliveryUnavailable" });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("answers 502 when the provider rejects the message", async () => {
    sendMock.mockResolvedValue({ data: null, error: { message: "domain not verified" } });

    const response = await POST(request());
    expect(response.status).toBe(502);
    const body = await response.json();
    expect(body).toEqual({ error: "deliveryFailed" });
    expect(JSON.stringify(body)).not.toContain("domain not verified");
  });

  it("answers 502 when the provider cannot be reached", async () => {
    sendMock.mockRejectedValue(new Error("getaddrinfo ENOTFOUND api.resend.com"));

    const response = await POST(request());
    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({ error: "deliveryFailed" });
  });

  it("sends to the fixed recipient with the visitor's address as Reply-To only", async () => {
    await POST(request());

    const payload = sendMock.mock.calls[0][0];
    expect(payload.to).toEqual(["band@example.com"]);
    expect(payload.from).toBe("site@example.com");
    expect(payload.replyTo).toBe("alice@example.com");
    expect(payload.subject).toBe("Beeka website inquiry — Press");
  });

  it("escapes HTML from the visitor while preserving the plain-text message", async () => {
    const message = "Is 5 < 6? <script>alert(1)</script>\n\nSecond paragraph.";
    await POST(request({ body: { ...validBody, message } }));

    const payload = sendMock.mock.calls[0][0];
    expect(payload.html).not.toContain("<script>");
    expect(payload.html).toContain("&lt;script&gt;");
    expect(payload.text).toContain(message);
  });
});

describe("POST /api/contact — logging and response hygiene", () => {
  it("never logs the full email, the name, the message, or the API key", async () => {
    const logs: string[] = [];
    vi.spyOn(console, "log").mockImplementation((...args) => {
      logs.push(args.join(" "));
    });

    const message = "Please do not print this sentence in the server logs.";
    await POST(request({ body: { ...validBody, message } }));

    const output = logs.join("\n");
    expect(output).toContain("outcome=sent");
    expect(output).not.toContain("alice@example.com");
    expect(output).toContain("a…e@example.com");
    expect(output).not.toContain("Alice Example");
    expect(output).not.toContain(message);
    expect(output).not.toContain("re_abcdef0123456789");
    expect(output).not.toContain("band@example.com");
  });

  it("never returns configuration or provider detail in any response body", async () => {
    const responses = await Promise.all([
      POST(request()),
      POST(request({ body: { name: "x" } })),
      POST(request({ origin: "https://evil.example" })),
    ]);

    for (const response of responses) {
      const text = JSON.stringify(await response.json());
      expect(text).not.toContain("re_");
      expect(text).not.toContain("band@example.com");
      expect(text).not.toContain("site@example.com");
      expect(text.toLowerCase()).not.toContain("resend");
    }
  });
});
