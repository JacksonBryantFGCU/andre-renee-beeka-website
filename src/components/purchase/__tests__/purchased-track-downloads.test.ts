/**
 * Markup-level tests for the per-track download UI.
 *
 * Rendered with `react-dom/server` — the project has no jsdom dependency, and
 * these assertions are about the HTML that ships: one control per purchased
 * track, accessible names that distinguish them, and the absence of any
 * private identifier. Per-track interaction state is exercised through the
 * route and authorization tests.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DownloadAction } from "../DownloadAction";
import { PurchasedTrackDownloads, type PurchasedTrackView } from "../PurchasedTrackDownloads";

const SESSION_ID = "cs_test_abc123";

const tracks: PurchasedTrackView[] = [
  { trackId: "t01", title: "The Long Room", trackNumber: 1, amountLabel: "$1.49" },
  { trackId: "t02", title: "Ash & Almond", trackNumber: 2, amountLabel: "$1.99" },
];

function render(list: PurchasedTrackView[] = tracks) {
  return renderToStaticMarkup(
    createElement(PurchasedTrackDownloads, { sessionId: SESSION_ID, tracks: list }),
  );
}

describe("PurchasedTrackDownloads", () => {
  const markup = render();

  it("renders one download control per purchased track", () => {
    const buttons = markup.match(/<button/g) ?? [];
    expect(buttons).toHaveLength(2);
  });

  it("gives each control an accessible name including its track title", () => {
    expect(markup).toContain('aria-label="Download The Long Room"');
    expect(markup).toContain('aria-label="Download Ash &amp; Almond"');
  });

  it("lists each track with its number and paid amount", () => {
    expect(markup).toContain("The Long Room");
    expect(markup).toContain("01");
    expect(markup).toContain("$1.49");
    expect(markup).toContain("02");
    expect(markup).toContain("$1.99");
  });

  it("renders a single track's row without inventing extra controls", () => {
    const single = render([tracks[0]]);
    expect((single.match(/<button/g) ?? [])).toHaveLength(1);
    expect(single).not.toContain("Ash");
  });

  it("starts every control enabled — one track's state does not disable others", () => {
    expect(markup).not.toContain("disabled=");
  });

  it("explains that links are temporary and re-requestable", () => {
    expect(markup).toContain("expires a few minutes later");
    expect(markup).toContain("request a new one");
    expect(markup).toContain("downloading one track never starts another");
  });

  it("offers no bulk or automatic download action", () => {
    expect(markup.toLowerCase()).not.toContain("download all");
    expect(markup).not.toContain("<a href=\"https://");
    expect(markup).not.toContain("<iframe");
  });

  it("renders no URL, object key, or Stripe identifier", () => {
    expect(markup).not.toContain("albums/");
    expect(markup).not.toContain("price_");
    expect(markup).not.toContain("prod_");
    expect(markup).not.toContain("X-Amz-Signature");
    expect(markup).not.toContain(".mp3");
    expect(markup).not.toContain(".flac");
  });

  it("does not render the Session ID into the markup", () => {
    expect(markup).not.toContain(SESSION_ID);
  });

  it("renders nothing clickable for an empty purchase list", () => {
    const empty = render([]);
    expect((empty.match(/<button/g) ?? [])).toHaveLength(0);
  });
});

describe("full-album DownloadAction is unchanged", () => {
  const markup = renderToStaticMarkup(createElement(DownloadAction, { sessionId: SESSION_ID }));

  it("still renders the album download control", () => {
    expect(markup).toContain("Download Album");
  });

  it("still exposes no session id or private identifier", () => {
    expect(markup).not.toContain(SESSION_ID);
    expect(markup).not.toContain("albums/");
  });

  it("is a distinct control from the per-track ones", () => {
    expect(markup).not.toContain("aria-label=\"Download The Long Room\"");
  });
});
