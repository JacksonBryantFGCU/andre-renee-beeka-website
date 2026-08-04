# Andre & Renee Beeka — artist website

A Next.js (App Router) + TypeScript + Tailwind prototype of the Andre & Renee
Beeka artist website: blues/rock/soul duo, music catalog, editorial pages, and
a photograph archive. All content is currently typed placeholder data; a
Sanity integration is planned on a separate branch (see [Sanity
integration](#sanity-integration) below).

## Implemented routes

| Route | Purpose |
| --- | --- |
| `/` | Homepage: hero, featured release, audio previews, across-the-years preview, contact sheet, press preview |
| `/about` | Artist bio, portraits, pull quote |
| `/albums` | Album catalog grid |
| `/albums/[slug]` | Album detail: artwork, format/quantity selection, track list, credits, related albums. Availability states: `available` (with or without a donation cause), `soldOut`, `comingSoon`; unknown slugs render the album `not-found` page |
| `/across-the-years` | Collaboration history timeline (unverified, clearly marked) |
| `/gallery` | Photograph collections with sticky category tabs and a keyboard-accessible lightbox |
| `/press` | Press and story listing |
| `/contact` | Contact form (prototype — see below) |
| `/design-system` | Internal reference for tokens/components. `noindex`, not linked from public nav |
| `/studio` | Sanity Studio mount point (visually untouched by this pass) |
| *(any other path)* | Global 404 |

## Design source of truth

Visual and content decisions come **only** from
`design-reference/Beeka Site v3.dc.html`. That folder is intentionally
untracked (see `.gitignore`) — it is a local reference, not part of the
shipped app, and should stay that way. Earlier exports (`v1`, `v2`,
`v2-print`) are superseded and are not used.

## Typography

Loaded via `next/font` in `src/app/layout.tsx`, exposed as CSS variables in
`src/app/globals.css`:

- **Instrument Serif** (`--font-display`) — display headings, album titles,
  major prices, and pull quotations only.
- **Archivo** (`--font-body` / `--font-sans`) — body copy, navigation,
  controls, and descriptive text.
- **Barlow Condensed** (`--font-meta`) — metadata: dates, formats, track
  numbers, badges, eyebrows.

## Color system

All colors are defined once as Tailwind v4 theme tokens in
`src/app/globals.css` (`@theme` block) and consumed as utility classes
(`bg-stage-blue`, `text-signal-teal`, …) — never as inline hex values outside
`/design-system`, which documents them for reference.

Core palette: Amplifier Black `#151515`, Warm Record Sleeve `#F1E6D2`,
Midnight Stage Blue `#183A5A`, Electric Denim `#28658A`, Archive Teal
`#1B4B4E`, Signal Teal `#7FBEBB`, Stage Cream `#F5EDDE`, Charcoal Ink
`#191817`, Smoke Gray `#9C9991`, Muted Graphite `#5F5B56`, Border Sand
`#D2C3AB`. Supporting values (hover states, disabled fills, placeholder-frame
slates) are also tokenized — see `globals.css` for the full list.

Visual language: square corners everywhere (`border-radius: 0`) except the
one approved transport control on the audio player, which carries a 3px
radius; 1px hairline borders; 2–3px rules for emphasis; no drop shadows, no
gradients (other than the two textural placeholder-frame overlays), no
glassmorphism.

## Breakpoints

The design uses exactly two breakpoints, not Tailwind's defaults. All other
default breakpoints are cleared in `globals.css` so they can't be used by
accident:

```css
--breakpoint-md: 760px;
--breakpoint-lg: 1000px;
```

## Placeholder-data structure

All content lives in `src/data/*.ts` and is typed against the contracts in
`src/data/types.ts`. Components only ever depend on these types — never on
the placeholder modules directly — so a later swap to a real data source
(Sanity) requires no UI changes, only a new implementation of the same
shapes.

Key types: `Album`, `Track`, `AlbumCredits`, `Artist`, `Quote`,
`Collaboration`, `GalleryImage`/`GalleryCollection`, `PressItem`,
`DonationCommitment`, and the shared `MediaAsset` union (`placeholder` vs.
`image`).

## Verification model

Every fact-bearing record extends `Verifiable`:

```ts
interface Verifiable {
  verification: "verified" | "unverified";
  verificationNote?: string;
}
```

`unverified` content originates from the design prototype and has not been
confirmed by the artists. It keeps a visible "to be confirmed" treatment in
the UI (one section-level notice plus, where relevant, one item-level marker
— intentionally not repeated on every field) and is never presented as
settled fact. This applies in particular to collaboration history in
`src/data/collaborations.ts` (every entry names a real public figure and
implies no endorsement), pricing, and donation terms.

## Placeholder media

`MediaAsset` is either:

- `{ kind: "placeholder", label, treatment, ratio, caption?, credit? }` — a
  CSS-rendered placeholder frame (with a photographic treatment: `neutral`,
  `bw`, `blue`, `stage`, `archive`) rendered by
  `src/components/media/PlaceholderMedia.tsx`. `label` doubles as the alt
  text.
- `{ kind: "image", src, alt, ratio, caption?, credit? }` — a real asset
  rendered through `next/image`.

### Replacing a placeholder with a real photograph

1. Add the image file under `public/` (or wire it to a real remote source).
2. In the relevant `src/data/*.ts` entry, change the `MediaAsset` value's
   `kind` from `"placeholder"` to `"image"` and supply `src`, `alt`, and the
   same `ratio`.
3. No component changes are required — `PlaceholderMedia` renders either
   variant from the same prop.

Ratios are enforced per asset (e.g. album art is always `4/5`, never
square) so a swapped image can't distort the layout.

## Adding album preview audio

Tracks carry `hasPreview: boolean` and `previewUrl: string | null` in
`src/data/albums.ts`. Every `previewUrl` currently ships `null`, so the
player renders those tracks as unavailable rather than faking playback.

To enable a 90-second preview for a track:

1. Drop the audio file into `public/audio/previews/`.
2. Set that track's `previewUrl` to the matching path, e.g.
   `"/audio/previews/the-long-room.mp3"`.

No other change is needed — `src/components/media/AudioPlayer.tsx` and
`useAudioPreview.ts` pick up the URL automatically.

## Prototype purchase behavior

`Album.purchase.kind` is `"placeholder"` until a real storefront exists, in
which case `PurchasePanel` renders a disabled "Buy Album" button with a note
that online purchasing isn't live yet. When a real external retailer link is
supplied (`kind: "external"`, `href` set), the same button becomes a working
link that opens the retailer in a new tab. There is no checkout route, no
Stripe or payment integration, and no "secure payment" copy anywhere in this
prototype — album pages only ever link out or explain that purchasing isn't
available yet.

## Prototype contact-form behavior

`src/components/contact/ContactForm.tsx` validates locally (name, email
shape, message, consent) and moves focus to an error summary on invalid
submit. On a valid submit it does **not** make a network request, does not
simulate a delay, and does not claim a message was sent — it shows a plain,
`aria-live` "Nothing was sent" notice explaining that the form isn't
connected. There is no API route, mail provider, or spam check behind it.

## Gallery / lightbox behavior

`GalleryBrowser` holds collection and open-image state; `GalleryLightbox` is
a dependency-free modal: focus moves in and is trapped on open, `Escape`
closes it, arrow keys move between photographs and wrap at both ends, the
image counter is in an `aria-live` region, and focus returns to the
thumbnail that opened the viewer on close. Body scroll is locked while it's
open.

## Unverified-content requirements

- Collaboration history (`/across-the-years`), pricing, and donation terms
  are unverified placeholder content and must keep their "to be confirmed"
  treatment until the artists sign off.
- No placeholder collaborator name or placeholder charity/organization name
  may appear in page metadata or structured data — those surfaces only carry
  confirmed, publishable facts.
- No fabricated public claims, and no links that point at destinations that
  don't exist (`socialLinks` / `streamingLinks` render as inert labels while
  `href` is `null`, never as `href="#"`).

## Real assets still needed

- Final artist and band photography to replace placeholder frames across
  the homepage, about, albums, across-the-years, and gallery pages.
- Final album artwork (currently placeholder `4/5` frames).
- Confirmed collaboration history (names, eras, relationships) from the
  artists.
- Confirmed pricing, formats, and release dates per album.
- Confirmed donation-commitment terms and tax-statement wording (legal
  review required before publication).
- Real social/streaming URLs.
- 90-second preview audio files, if the artists want track previews live.
- Real press URLs for any story currently marked "not yet available."

## Sanity integration

This branch (`feat/website-ui`) intentionally does not wire up Sanity as a
data source. Schema files exist under `src/sanity` and the Studio is mounted
at `/studio`, but every page still reads from `src/data/*.ts`. Connecting
real content is scoped to a separate branch/phase; when it happens, only the
data-fetching layer should need to change, since components depend on the
`src/data/types.ts` contracts rather than the placeholder modules.

## Development

```bash
pnpm install
pnpm dev      # start the dev server at http://localhost:3000
pnpm lint     # eslint
pnpm exec tsc --noEmit   # typecheck
pnpm build    # production build
```

### Known workspace-root warning

Next.js may emit a "Warning: Next.js inferred your workspace root" message
during `dev`/`build` if more than one lockfile is present on your machine
outside this project. It's informational and does not affect this project's
build; it can be silenced by setting `turbopack.root` (or `outputFileTracingRoot`)
in `next.config.ts` if it becomes noisy, but doing so is not required for a
correct build.

## `design-reference/` handling

`design-reference/` holds the source-of-truth HTML export(s) used to build
this site. It is git-ignored and must stay untracked — don't `git add` it,
and don't commit generated copies of it elsewhere in the repo.
