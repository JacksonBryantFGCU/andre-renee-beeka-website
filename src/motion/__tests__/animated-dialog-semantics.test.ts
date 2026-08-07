/**
 * The two dialogs that gained enter/exit animations in the motion phase.
 *
 * Animating a dialog is where accessibility most easily regresses, because an
 * exit animation keeps a closed dialog in the DOM after focus has left it.
 * These tests hold the line on the semantics rather than on the animation:
 * the viewer is rendered and its real markup asserted, and the mobile menu —
 * which needs Next's router context to render — is checked at source level in
 * the same style as `src/seo/__tests__/route-safety.test.ts`.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GalleryLightbox } from "@/components/gallery/GalleryLightbox";
import type { GalleryImage } from "@/data/types";

const SRC = path.resolve(__dirname, "../..");
const read = (relativePath: string) =>
  readFileSync(path.join(SRC, relativePath), "utf8");

function image(id: string): GalleryImage {
  return {
    id,
    wide: false,
    media: {
      kind: "placeholder",
      label: `Photograph ${id}`,
      caption: `Caption ${id}`,
      treatment: "bw",
      ratio: "4/5",
    },
  };
}

const images = [image("a"), image("b"), image("c")];

const markup = renderToStaticMarkup(
  createElement(GalleryLightbox, {
    images,
    index: 1,
    onClose: () => {},
    onNext: () => {},
    onPrevious: () => {},
  }),
);

describe("gallery lightbox semantics survive the animation", () => {
  it("is still a modal dialog with an accessible name", () => {
    expect(markup).toContain('role="dialog"');
    expect(markup).toContain('aria-modal="true"');
    expect(markup).toContain('aria-label="Photograph viewer"');
  });

  it("still announces its position in a live region", () => {
    expect(markup).toContain('aria-live="polite"');
    expect(markup).toContain("2 of 3");
  });

  it("still offers close and both directions, with real labels", () => {
    expect(markup).toContain("Close viewer");
    expect(markup).toContain("Previous photograph");
    expect(markup).toContain("Next photograph");
  });

  it("renders the caption for the photograph being viewed", () => {
    expect(markup).toContain("Caption b");
  });

  it("is not inert while it is open", () => {
    // `inert` is applied only during the exit animation. If it leaked into
    // the open state the whole viewer would be unreachable.
    expect(markup).not.toMatch(/<div[^>]*\sinert=""/);
  });

  it("keeps its focus trap, Escape handling, and arrow navigation", () => {
    const source = read("components/gallery/GalleryLightbox.tsx");

    expect(source).toContain('event.key === "Escape"');
    expect(source).toContain('event.key === "ArrowLeft"');
    expect(source).toContain('event.key === "ArrowRight"');
    expect(source).toContain('event.key !== "Tab"');
  });

  it("makes the exiting viewer inert and detaches its key handler", () => {
    const source = read("components/gallery/GalleryLightbox.tsx");

    // Focus returns to the gallery the moment the viewer closes, so for the
    // length of the exit the dialog must be unreachable and deaf to keys.
    expect(source).toContain("useIsPresent()");
    expect(source).toContain("inert={!isPresent}");
    expect(source).toContain("if (!isPresent) return;");
  });

  it("still restores focus to the item that opened it", () => {
    const browser = read("components/gallery/GalleryBrowser.tsx");

    expect(browser).toContain("originRef.current?.focus()");
  });
});

describe("mobile menu semantics survive the animation", () => {
  const source = read("components/layout/MobileMenu.tsx");

  it("keeps the trigger's expanded state and panel association", () => {
    expect(source).toContain("aria-expanded={open}");
    expect(source).toContain('aria-controls="mobile-menu"');
    expect(source).toContain('id="mobile-menu"');
  });

  it("keeps the dialog role and its accessible name", () => {
    expect(source).toContain('role="dialog"');
    expect(source).toContain('aria-label="Site menu"');
  });

  it("keeps the focus trap, Escape handling, and scroll lock", () => {
    expect(source).toContain('event.key === "Escape"');
    expect(source).toContain('event.key !== "Tab"');
    expect(source).toContain('body.style.overflow = "hidden"');
  });

  it("still returns focus to the trigger on close", () => {
    expect(source).toContain("previouslyFocused?.focus()");
  });

  it("drives every accessibility behaviour from `open`, not from the animation", () => {
    // The effect depends on `open` alone. If it were keyed to an animation
    // callback instead, the focus trap would engage late and release late.
    expect(source).toMatch(/\}, \[open\]\);/);
  });

  it("makes the exiting panel inert and drops its modal claim", () => {
    expect(source).toContain("useIsPresent()");
    expect(source).toContain("inert={!isPresent}");
    expect(source).toContain('aria-modal={isPresent ? "true" : undefined}');
  });
});
