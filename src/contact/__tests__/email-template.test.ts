import { describe, expect, it } from "vitest";

import { buildContactEmailSubject, composeContactEmail, escapeHtml } from "../email-template";

const base = {
  name: "Alice Example",
  email: "alice@example.com",
  inquiryType: "booking" as const,
  message: "Could you play at our hall in March?",
  submittedAt: new Date("2026-08-06T12:00:00.000Z"),
  requestId: "11111111-2222-3333-4444-555555555555",
};

describe("contact email composition", () => {
  it("builds the subject from the server's own inquiry-type label", () => {
    expect(buildContactEmailSubject("booking")).toBe("Beeka website inquiry — Performance booking");
    expect(buildContactEmailSubject("press")).toBe("Beeka website inquiry — Press");
  });

  it("includes the visitor's details, the time, and the reference id", () => {
    const email = composeContactEmail(base);
    expect(email.text).toContain("Alice Example");
    expect(email.text).toContain("alice@example.com");
    expect(email.text).toContain("Performance booking");
    expect(email.text).toContain("2026-08-06T12:00:00Z (UTC)");
    expect(email.text).toContain(base.requestId);
  });

  it("preserves the plain-text message exactly", () => {
    const message = "Line one.\nLine two.\n\nNew paragraph.";
    const email = composeContactEmail({ ...base, message });
    expect(email.text).toContain(message);
  });

  it("escapes HTML in every visitor-supplied value", () => {
    const email = composeContactEmail({
      ...base,
      name: '<script>alert("x")</script>',
      message: "5 < 6 & 7 > 2 <img src=x onerror=alert(1)>",
    });

    expect(email.html).not.toContain("<script>");
    expect(email.html).not.toContain("<img");
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).toContain("5 &lt; 6 &amp; 7 &gt; 2");
    // The plain-text part is not markup and is left exactly as written.
    expect(email.text).toContain("<script>");
  });

  it("renders paragraphs and line breaks in the HTML part", () => {
    const email = composeContactEmail({ ...base, message: "One\nTwo\n\nThree" });
    expect(email.html).toContain("One<br />Two");
    expect(email.html).toContain("<p style=\"margin:0 0 14px;\">Three</p>");
  });

  it("omits request metadata that is not needed to answer the message", () => {
    const email = composeContactEmail(base);
    for (const part of [email.text, email.html]) {
      expect(part.toLowerCase()).not.toContain("user-agent");
      expect(part.toLowerCase()).not.toContain("ip address");
      expect(part.toLowerCase()).not.toContain("cookie");
      expect(part.toLowerCase()).not.toContain("resend");
      expect(part).not.toContain("cs_test_");
    }
  });

  it("escapes the five HTML-significant characters", () => {
    expect(escapeHtml(`<>&"'`)).toBe("&lt;&gt;&amp;&quot;&#39;");
  });
});
