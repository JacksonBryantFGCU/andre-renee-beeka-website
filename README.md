# Andre & Renee Beeka — artist website

A Next.js (App Router) + TypeScript + Tailwind build of the Andre & Renee
Beeka artist website: blues/rock/soul duo, music catalog, editorial pages,
and a photograph archive.

**The public UI is complete.** **The Sanity CMS foundation (schema, typed
data-access layer, Studio) also exists** on this branch, but **public pages
do not read from Sanity yet** — every page still imports from
`src/data/*.ts`. Wiring pages to live content is a separate, later phase
(see [Current integration status](#current-integration-status)).

## Tech stack

- **Next.js** (App Router) + **TypeScript** + **Tailwind v4**
- **Sanity** — Studio mounted at `/studio`, schema in `src/sanity`, typed
  query layer in `src/content`
- **Stripe** (test mode) — full-album and individual-track Checkout, webhook
  verification, and private **Cloudflare R2** fulfillment
- **Resend** — contact-form delivery only
- **Motion for React** — one site-wide animation boundary
- **Analytics** — a layered, consent-aware integration of Cloudflare Web
  Analytics, Vercel Web Analytics / Speed Insights, and GA4. Off by default
  and off in every environment today; see [Analytics](#analytics-phase-13)
- No authentication, and no live payments

## Public routes

| Route | Purpose |
| --- | --- |
| `/` | Homepage: hero, featured release, audio previews, across-the-years preview, contact sheet, press preview |
| `/about` | Artist bio, portraits, pull quote |
| `/albums` | Album catalog grid |
| `/albums/[slug]` | Album detail: artwork, format/quantity selection, track list, credits, related albums. Availability states: `available` (with or without a donation cause), `soldOut`, `comingSoon`; unknown slugs render the album `not-found` page |
| `/across-the-years` | Collaboration history timeline (unverified, clearly marked) |
| `/gallery` | Photograph and video collections with sticky category tabs and a keyboard-accessible lightbox |
| `/press` | Press and story listing |
| `/contact` | Contact form — delivers by email, see [Contact form architecture](#contact-form-architecture) |
| `/design-system` | Internal reference for tokens/components. `noindex`, not linked from public nav |
| `/studio` | Sanity Studio mount point (visually untouched by the UI polish pass) |
| *(any other path)* | Global 404 |

## Design system

### Design source of truth

Visual and content decisions come **only** from
`design-reference/Beeka Site v3.dc.html`. That folder is intentionally
untracked (see `.gitignore`) — it is a local reference, not part of the
shipped app, and should stay that way. Earlier exports (`v1`, `v2`,
`v2-print`) are superseded and are not used.

### Typography

Loaded via `next/font` in `src/app/layout.tsx`, exposed as CSS variables in
`src/app/globals.css`:

- **Instrument Serif** (`--font-display`) — display headings, album titles,
  major prices, and pull quotations only.
- **Archivo** (`--font-body` / `--font-sans`) — body copy, navigation,
  controls, and descriptive text.
- **Barlow Condensed** (`--font-meta`) — metadata: dates, formats, track
  numbers, badges, eyebrows.

### Color system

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

### Breakpoints

The design uses exactly two breakpoints, not Tailwind's defaults. All other
default breakpoints are cleared in `globals.css` so they can't be used by
accident:

```css
--breakpoint-md: 760px;
--breakpoint-lg: 1000px;
```

## Motion

The approved v3 design contains no animation. Everything below was added on
top of it and has to earn its place: motion here is editorial punctuation —
elegant, warm, restrained — not decoration. Nothing animates that would
otherwise be instant, and no animation ever stands between a visitor and
content, a control, a Checkout, a download, or audio playback.

### Library

[Motion for React](https://motion.dev) (`motion`, imported from
`motion/react`). It is the only animation dependency, and a test enforces
that: no GSAP, no Lenis, no locomotive-scroll, no Three.js, no Lottie, no
scroll-jacking, no custom cursor. Short hover/focus/press effects stay as CSS
transitions, because a JavaScript animation buys nothing for a two-state
colour or transform change.

### Architecture

Everything lives in `src/motion/`:

| File | Role |
| --- | --- |
| `config.ts` | Timing, easing, distance, and stagger tokens. Pure data, no imports. |
| `variants.ts` | Reveal variants as delay-taking factories. Pure data. |
| `MotionProvider.tsx` | The one `LazyMotion` + `MotionConfig` boundary, mounted in the root layout. |
| `Reveal.tsx` | Reveals children once, on mount or on viewport entry. |
| `Stagger.tsx` | `Stagger` container + `StaggerItem`, for grids and lists. |
| `FadeIn.tsx` | Entrance for state-driven content (status messages, mode switches). |
| `Parallax.tsx` | Bounded scroll-linked depth. Home hero only. |
| `TimelineRail.tsx` | Scroll-linked progress rule. Archive list only. |

`config.ts` and `variants.ts` are pure and unit-tested directly. The rest are
thin Client Components.

**The server-first architecture is intact.** Every page and the root layout
are still Server Components. Motion is introduced by wrapping *content* in a
small client wrapper, which receives already-server-rendered children as
props — so `Hero`, `AlbumCard`, `StoryCard` and the rest never became client
code. The only components converted for this phase were `NavLink` (needs
`usePathname` for `aria-current`) and the already-client `MobileMenu`,
`GalleryBrowser`, `GalleryLightbox`, `PurchasePanel`, `TrackSelector`,
`TrackList`, and `ContactForm`.

### Tokens

Reach for these rather than inventing a number:

| Token | Value | Used for |
| --- | --- | --- |
| `duration.micro` | 180ms | hover, press, icon |
| `duration.ui` | 260ms | status message, mode switch, menu item |
| `duration.section` | 550ms | section reveal |
| `duration.hero` | 750ms | hero entrance |
| `distance.reveal` | 20px | standard vertical reveal |
| `distance.revealSm` | 12px | dense/repeated items |
| `distance.parallax` | 28px | maximum scroll-linked travel |
| `stagger.tight/base/loose` | 50/70/90ms | steps between siblings |
| card lift | 3px | `AlbumCard` hover/focus |
| image hover scale | 1.02–1.03 | artwork, press, gallery |

One easing curve for entrances (`ease.standard`) and one for exits
(`ease.exit`). No springs except the heavily-damped one smoothing the archive
rail — bounce reads as playful, not cinematic.

### Reduced motion

Mandatory and layered:

1. `MotionConfig reducedMotion="user"` in `MotionProvider` — the global backstop.
2. Every wrapper calls `useReducedMotion()` and, when set, renders a **plain
   element with no Motion attached**. Content is final on first paint — not
   merely transform-free.
3. The pre-existing CSS kill switch in `globals.css` collapses every CSS
   transition, and `motion-reduce:transform-none` guards the hover transforms.

With reduced motion on: no parallax, no timeline fill, no reveals, no
staggers, no hover/press movement. The mobile menu, gallery lightbox, purchase
UI, audio, and contact form are all fully functional and identical.

### Content is never hidden behind an animation

A reveal starts at `opacity: 0`, so with scripting off it would never appear.
The root layout ships a `<noscript>` rule forcing every `[data-reveal]`
element to its final state, and a test asserts both the rule and that every
wrapper which starts hidden carries the attribute.

### Scroll animation limits

Scroll-linked motion is used in exactly two places — the home hero's depth
drift and the archive timeline rail — and a test asserts that `useScroll` is
imported nowhere else. Native scrolling is untouched: no wheel, touchmove, or
scroll listeners, no smooth-scroll library, no `scrollIntoView`, no
`scroll-behavior: smooth`, no scroll-position overrides.

### Performance rules

- Animate `opacity` and transforms only. A test forbids width, height, top,
  left, margin, padding, box-shadow, and filter in every variant.
- Reveals run **once** (`viewport.once`), never replaying on re-entry.
- No continuous or idle animation anywhere, so nothing runs off-screen.
- `priority` images and H1s use the transform-only `rise` variant, because an
  element that fades in cannot be the LCP until the fade finishes.
- The home hero image has **no** entrance animation at all.

### Layout caveat — read before adding a reveal

A transform makes an element the containing block for `position: fixed` and
**breaks `position: sticky` on its descendants.** Never wrap:

- the sticky site header
- the gallery's sticky category strip
- the album page's sticky artwork column
- anything that renders a modal

Reveal the content *inside* them instead. The album page and the gallery page
both do this, with a comment saying why.

### Adding a new animated component

1. Pick an existing variant from `variants.ts`. Add one only if nothing fits,
   and keep it opacity/transform-only with a fully-visible `visible` state.
2. Wrap the content in `Reveal`, or replace the group's existing wrapper
   element with `Stagger` + `StaggerItem` (pass `as` to keep the semantics —
   a list stays an `<ol>`).
3. Use `FadeIn` for content that appears in response to a user action.
4. Never wrap a live region, a focus target, a price, or a sticky element.
5. Use `m.*`, never `motion.*` — `LazyMotion` runs in `strict` mode and a
   full `motion` component will throw.
6. Run `pnpm test`; the guards in `src/motion/__tests__/` will catch most
   mistakes.

### Manual motion QA

See the checklist in **Manual motion QA matrix** below.

## Local development

```bash
pnpm install
pnpm dev          # start the dev server at http://localhost:3000
pnpm lint         # eslint
pnpm typecheck    # tsc --noEmit
pnpm build        # production build
```

### Known workspace-root warning

Next.js may emit a "Warning: Next.js inferred your workspace root" message
during `dev`/`build` if more than one lockfile is present on your machine
outside this project. It's informational and does not affect this project's
build; it can be silenced by setting `turbopack.root` (or
`outputFileTracingRoot`) in `next.config.ts` if it becomes noisy, but doing
so is not required for a correct build.

### `design-reference/` handling

`design-reference/` holds the source-of-truth HTML export(s) used to build
this site. It is git-ignored and must stay untracked — don't `git add` it,
and don't commit generated copies of it elsewhere in the repo.

## Placeholder and verification model

All content currently rendered on public pages lives in `src/data/*.ts` and
is typed against the contracts in `src/data/types.ts`. Components only ever
depend on these types — never on the placeholder modules directly — so
swapping in the Sanity-backed data source requires no UI changes, only
wiring each page to the matching function in `src/content/`.

Key types: `Album`, `Track`, `AlbumCredits`, `Artist`, `Quote`,
`Collaboration`, `GalleryImage`/`GalleryCollection`, `PressItem`,
`DonationCommitment`, and the shared `MediaAsset` union (`placeholder` vs.
`image`).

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
settled fact. **Collaborator relationships and donation details require
confirmation** from the artists before publication — this applies in
particular to collaboration history in `src/data/collaborations.ts` (every
entry names a real public figure and implies no endorsement), pricing, and
donation terms.

### Placeholder media

`MediaAsset` is either:

- `{ kind: "placeholder", label, treatment, ratio, caption?, credit? }` — a
  CSS-rendered placeholder frame (with a photographic treatment: `neutral`,
  `bw`, `blue`, `stage`, `archive`) rendered by
  `src/components/media/PlaceholderMedia.tsx`. `label` doubles as the alt
  text.
- `{ kind: "image", src, alt, ratio, caption?, credit? }` — a real asset
  rendered through `next/image`.

**Replacing a placeholder with a real photograph:**

1. Add the image file under `public/` (or wire it to a real remote source).
2. In the relevant `src/data/*.ts` entry, change the `MediaAsset` value's
   `kind` from `"placeholder"` to `"image"` and supply `src`, `alt`, and the
   same `ratio`.
3. No component changes are required — `PlaceholderMedia` renders either
   variant from the same prop.

Ratios are enforced per asset (e.g. album art is always `4/5`, never
square) so a swapped image can't distort the layout.

### Adding album preview audio

Preview clips are managed in Sanity, not in this repository. See
[Public audio previews](#public-audio-previews) for the content model, the
Studio upload steps, the recommended clip specification, and the
`pnpm audio:diagnose` diagnostic.

The placeholder tracks in `src/data/albums.ts` still carry
`hasPreview: boolean` and `previewUrl: string | null`; every `previewUrl`
ships `null`, so those tracks render as unavailable rather than faking
playback. That fallback data is only used when Sanity is unconfigured.

## Prototype-only behavior

**Purchases are prototype-only.** `Album.purchase.kind` is `"placeholder"`
until a real storefront exists, in which case `PurchasePanel` renders a
disabled "Buy Album" button with a note that online purchasing isn't live
yet. When a real external retailer link is supplied (`kind: "external"`,
`href` set), the same button becomes a working link that opens the retailer
in a new tab. There is no checkout route, no webhook route, no download
route, and no "secure payment" copy anywhere in this codebase — album pages
only ever link out or explain that purchasing isn't available yet. A
Stripe/R2 **digital-commerce foundation** exists server-side (see
[Digital commerce architecture](#digital-commerce-architecture)) but does
not yet power any customer-facing purchase or download.

**The contact form is no longer a prototype.** It submits to
`POST /api/contact`, which delivers the message by email to a fixed,
server-configured recipient — see
[Contact form architecture](#contact-form-architecture). It still never
claims a delivery that did not happen: with email unconfigured, or when the
provider refuses the message, the form says plainly that nothing was sent.
Nothing is stored: there is no contact-message database, no mailing list,
and no automated reply.

### Gallery / lightbox behavior

`GalleryBrowser` holds collection and open-image state; `GalleryLightbox` is
a dependency-free modal: focus moves in and is trapped on open, `Escape`
closes it, arrow keys move between photographs and wrap at both ends, the
image counter is in an `aria-live` region, and focus returns to the
thumbnail that opened the viewer on close. Body scroll is locked while it's
open.

The grid uses justified rows (`src/components/gallery/justified-layout.ts`):
each photo keeps the shape of its uploaded file (after any Studio crop) and
every row fills the page width, so no shape can leave a hole. An item with
`mediaType: "video"` shows a play badge and opens as a player in the same
viewer. Sanity does not record video dimensions, so the browser reads them from
the file. Featured videos are not used in the home page photo strip.

### Unverified-content requirements

- Collaboration history (`/across-the-years`), pricing, and donation terms
  are unverified placeholder content and must keep their "to be confirmed"
  treatment until the artists sign off.
- No placeholder collaborator name or placeholder charity/organization name
  may appear in page metadata or structured data — those surfaces only carry
  confirmed, publishable facts.
- No fabricated public claims, and no links that point at destinations that
  don't exist (`socialLinks` / `streamingLinks` render as inert labels while
  `href` is `null`, never as `href="#"`).
- No preview mode, live editing, or working *live* Stripe Checkout exists
  anywhere in this codebase — don't describe any of them as implemented.
  The digital-commerce foundation (server-only config, Sanity fields,
  readiness resolver, diagnostics) exists but deliberately stops short of a
  live purchase — see
  [Digital commerce architecture](#digital-commerce-architecture).
  Contact-form email delivery **is** implemented (see
  [Contact form architecture](#contact-form-architecture)), but requires a
  provider account and a verified sending domain before it delivers
  anything in production.

## Sanity CMS architecture

This project has a Sanity Studio embedded at **`/studio`** (see
`src/app/studio/[[...tool]]/page.tsx`), backed by a schema, a typed
data-access layer, and a normalization layer that converts Sanity content
into the same contracts the UI already uses from `src/data/types.ts`.

**Public pages do not read from Sanity yet.** This phase builds the CMS and
data layer only; a later wiring phase will swap each page's placeholder-data
import for the matching function in `src/content/`, with no UI changes
required. Authentication and draft/live preview are deliberately out of
scope and remain deferred. (Stripe/checkout and contact-form email delivery
were both out of scope when this section was written; both have since been
built — see [Digital commerce architecture](#digital-commerce-architecture)
and [Contact form architecture](#contact-form-architecture).)

### Environment variables

Copy `.env.example` to `.env.local` and fill in your project details:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | Your Sanity project ID. Public. |
| `NEXT_PUBLIC_SANITY_DATASET` | Dataset name, typically `production`. Public. |
| `NEXT_PUBLIC_SANITY_API_VERSION` | Dated API version (`YYYY-MM-DD`). |

No write token is required anywhere in the app. The public client
(`src/sanity/lib/client.ts`) is read-only and only ever fetches published
content. The one command that writes to Sanity — `pnpm sanity:seed` — uses
your own CLI login (`npx sanity login`) via `--with-user-token`, not an
environment variable. **`.env.local` is never committed** — it's git-ignored
and holds only the public, non-secret variables above.

If these variables are absent, the Studio route will fail to load (expected
— it needs a live project to edit), but the rest of the app is unaffected
since no page reads from Sanity yet. Once page-wiring lands, the content
layer in `src/content/` is built to fall back to placeholder data whenever
Sanity is unconfigured — see "Fallback to placeholder content" below.

### Studio usage

Run `pnpm dev` and open `http://localhost:3000/studio`. The Studio requires
the environment variables above to be set; without them the route fails to
load (the rest of the site is unaffected).

## Schema inventory

Documents (`src/sanity/schemaTypes/documents/`):

| Document | Purpose |
| --- | --- |
| `siteSettings` | Singleton — site-wide copy, contact info, social/streaming links, default SEO. |
| `artistProfile` | Andre, Renee, or Duo profile — bio, portrait, featured quote. |
| `album` | A release — formats, tracks, credits, purchase links, donation commitment. |
| `collaboration` | An "Across the Years" entry. Defaults to `unconfirmed`. |
| `galleryImage` | A single gallery photo or uploaded video (`mediaType`), with category and credit. |
| `pressEntry` | An internally authored story or an externally published press mention. |

Reusable objects (`src/sanity/schemaTypes/objects/`): `verification`, `seo`,
`socialLink`, `streamingLink`, `albumFormat`, `track`, `albumCredits`,
`purchaseLink`, `donationCommitment`.

### Singleton behavior (`siteSettings`)

`siteSettings` is enforced as a singleton two ways, not by naming
convention alone:

1. **Studio structure** (`src/sanity/structure.ts`) opens it at a fixed
   document ID (`siteSettings`) instead of listing it as a generic
   document type, so there is only ever one entry point to it.
2. **`sanity.config.ts`** filters the global "create new document" menu to
   exclude `siteSettings`, and restricts its document actions to
   publish/discard/restore — Studio cannot duplicate or delete it.

### The verification model (Sanity side)

Every document and most reusable objects carry a `verification` object
(`status: "unverified" | "verified"`, plus `note`, `verifiedAt`,
`verifiedBy`). It **defaults to `unverified`** everywhere. Named
collaborators, biographies, donation details, album facts, quotes, and
commercial information must be confirmed by the artists before being
presented to the public as fact — the normalizers in `src/content/normalize/`
always read this field and never assume verified-by-omission.

`collaboration.relationshipType` defaults to `unconfirmed` specifically so
an unconfirmed "Across the Years" entry can never silently render with a
confirmed-sounding relationship label — the normalizer forces
`verification: "unverified"` on any `unconfirmed` entry regardless of what
its `verification` field says.

### Content editing guide

- **Add an album**: Studio → Albums → All Albums → Create. Fill in title,
  slug, cover image, and availability at minimum.
- **Add formats**: inside the album, add entries to **Formats** — set an
  `id` (e.g. `vinyl`), a `formatType`, and a numeric `price`. Only `vinyl`,
  `cd`, and `digital` format types currently render on the site (the
  frontend contract doesn't yet model `other`).
- **Add tracks & previews**: add entries to **Tracks**. Set `previewEnabled`
  to show a preview affordance, then supply either a **preview audio file**
  or a **preview external URL** — small clips only. Don't upload full songs
  or video as Sanity file assets.
- **Add a purchase link**: add an entry to **Purchase links**. Leave
  `kind: placeholder` until a real link exists; switch to `external` and
  fill in `provider` + `url` when one is ready. No payment/API keys ever go
  in this field — public URLs only.
- **Add a donation commitment**: enable it inside the album's **Donation
  commitment** field, choose percentage or fixed amount, and fill in the
  `disclosure` and `retailPurchaseDisclaimer` copy. This is a legal/
  commercial statement — leave `verification` as `unverified` until the
  artists sign off on the exact wording.
- **Add a collaboration entry safely**: Studio → Collaborations → Create.
  `relationshipType` defaults to `unconfirmed` — leave it there until the
  artists confirm the specific relationship, dates, and any restrictions.
  Nothing in this document type should ever imply endorsement on its own.
- **Add gallery photos, videos and credits**: Studio → Gallery → Create, then
  choose Photo or Video. Videos are uploaded MP4 or WebM files; a cover image is
  optional. `altText` is required; `photographer`/`credit` are optional but should be filled in
  whenever known.
- **Add external press**: Studio → Press & Stories → Create, entry type
  `Press`/`Review`/`Interview`/`News`, set `publicationName` and
  `externalUrl`. Do not paste the external article's body into `body` —
  that field is for internally authored `story` entries only.

### Fallback to placeholder content

`src/content/fetch.ts` implements the fallback strategy used by every
function in `src/content/`:

- **Sanity unconfigured** (no env vars) → falls back to placeholder data
  silently. This is the expected state for a fresh checkout.
- **Query succeeds but nothing is seeded yet** → also falls back silently,
  since an empty dataset is expected before Studio has been populated.
- **Query throws** (bad query, network error, misconfigured project) →
  logs the error with `console.error` so it's visible in dev/CI output, and
  still falls back to placeholder data so the build doesn't fail.

This means `pnpm build` succeeds whether or not Sanity has been configured
or populated yet.

### How the future page-wiring phase will work

Each function in `src/content/` (`getSiteSettings`, `getArtists`,
`getAlbums`, `getAlbumBySlug`, `getFeaturedCollaborations`,
`getGalleryCollections`, `getFeaturedPressEntries`, etc.) already returns
data shaped to the existing `src/data/types.ts` contracts. Wiring a page
means replacing its `import { ... } from "@/data"` with the matching
`import { ... } from "@/content"` call — no component or type changes
required, because the normalizers in `src/content/normalize/` already do
that conversion.

## Type generation

Query-result types are generated with Sanity TypeGen and re-exported
through `src/sanity/types.ts`:

```bash
pnpm sanity:schema:extract   # schema.json
pnpm sanity:typegen          # schema.json + sanity.types.ts
```

`sanity.types.ts` and `schema.json` are committed so types are available
immediately after `git pull` without running the extraction step. Re-run
`pnpm sanity:typegen` after changing any schema field or GROQ query in
`src/sanity/lib/queries.ts`.

`overloadClientMethods` is disabled in `sanity.cli.ts` — the generated
module augmentation for `client.fetch()` requires `@sanity/client` as a
*direct* dependency to resolve, and this project only depends on it
transitively through `next-sanity`/`sanity`. Instead, `src/content/*.ts`
imports each `*_QUERY_RESULT` type explicitly and passes it to
`client.fetch<...>()`.

## Seed workflow

`scripts/seed.ts` transforms the existing placeholder data into
`createOrReplace` mutations, so Studio has representative prototype content
instead of an empty dataset.

```bash
npx sanity login              # once, to authenticate the CLI
pnpm sanity:seed              # dry run — prints what would be written
pnpm sanity:seed -- --yes     # writes to the configured dataset
```

**The seed command is dry-run by default** — `pnpm sanity:seed` alone never
writes to Sanity; only `-- --yes` does.

- Every seeded document uses a deterministic `seed.*` document ID (e.g.
  `seed.album.the-long-room`), so seeded content is easy to identify, safe
  to re-run, and never collides with documents created in Studio. The one
  exception is `siteSettings`, seeded at its fixed singleton ID.
- Every seeded document is explicitly marked `verification.status:
  "unverified"`, regardless of how the placeholder copy reads.
- The script never writes without the explicit `--yes` flag, and never
  requires (or accepts) a token in `.env` — it authenticates via your CLI
  login.
- `createOrReplace` is scoped to just these `seed.*`/`siteSettings`
  documents, so re-running the script cannot touch unrelated content.

## Digital commerce architecture

**Phase 7A status: server-only foundation only. No working checkout, no
webhook, no customer download, no live payment.** This section documents
what exists today; it is not a description of a working purchase flow.

### Intended future architecture

Digital purchases are meant to eventually work like this: the browser sends
only a stable album slug and format ID; the server looks up the matching
Stripe Price and R2 object from Sanity, creates a Stripe-hosted Checkout
Session, and — after a webhook confirms payment — issues a short-lived
presigned R2 download link. The browser never supplies a price, a Stripe
Price/Product ID, or an R2 object key, and no permanent public URL to an
album file is ever created.

### Server-only module architecture

Every module under `src/commerce/` falls into one of two families:

- **Pure / CLI-safe** (`env.ts`, `types.ts`, `errors.ts`, `validation.ts`,
  `readiness.ts`, `sanity-mapping.ts`, `stripe-client.ts`, `r2-client.ts`,
  `lookup-core.ts`) — no `import "server-only"`. These hold all the actual
  logic, including the two that touch credentials (`stripe-client.ts`,
  `r2-client.ts`). They're safe to import from a `sanity exec`/tsx CLI
  script, which runs outside Next's webpack pipeline — the `server-only`
  package throws unconditionally in that context, which is why it can't
  live here.
- **Next-guarded wrappers** (`stripe.ts`, `r2.ts`, `lookup.ts`) — a few
  lines each, `import "server-only"` plus `export * from "./<pure-module>"`.
  Application route handlers and server components should import these,
  never the pure modules directly, so an accidental import from a
  `"use client"` file fails the Next.js build immediately.

CLI scripts (`scripts/commerce-*.ts`) always import the pure modules
directly. No client component imports anything under `src/commerce/`.

- **`src/commerce/env.ts`** — the one place `process.env` is read for
  Stripe/R2 configuration. Every reader is non-throwing: an unconfigured or
  partially-configured environment is a valid state (`unconfigured` /
  `stripeOnly` / `r2Only` / `foundationConfigured`), not an error, so the
  public site builds and renders with no commerce variables set at all.
- **`src/commerce/types.ts`** — domain types (`CommerceReadinessState`,
  `TrustedCommerceFormat`, `TrustedCommerceLookup`, `PrivateFulfillmentConfig`,
  `R2ObjectMetadataResult`, `R2PresignResult`, etc.). Raw Stripe/R2 SDK types
  and raw Sanity query-result types never cross into UI components.
- **`src/commerce/sanity-mapping.ts`** — the single shared mapper from a raw
  Sanity `albumFormat` record to `TrustedCommerceFormat`. Used by
  `content/normalize/album.ts`, `commerce/lookup-core.ts`, and
  `scripts/commerce-diagnose.ts` — Stripe/R2 identifiers are never re-parsed
  in more than this one place.
- **`stripe-client.ts` / `r2-client.ts`** (via the guarded `stripe.ts` /
  `r2.ts` wrappers in application code) — lazy clients. Neither makes a
  network call at import time. The Stripe client refuses to initialize with
  a live secret key outside `NODE_ENV=production`. No Product, Price,
  Checkout Session, Payment Intent, Charge, upload, or delete call exists
  anywhere in the codebase — only read-only operations (Stripe
  balance-retrieve, R2 `HeadBucket`/`HeadObject`/`GetObject`-presign).
- **`src/commerce/readiness.ts`** — the resolver. Given a trusted,
  server-only album-format record, it returns one of four public states:
  `physical` (not digital), `unavailable` (digital, commerce not enabled),
  `configuring` (enabled but incomplete/unverified), or `testReady` (fully
  configured and verified). It never makes a network call and never throws.
- **`src/commerce/lookup-core.ts`** (via the guarded `lookup.ts` wrapper) —
  `getTrustedCommerceFormat(albumSlug, formatId)`, the dedicated,
  server-only trusted lookup groundwork for Phase 7C/7D. Reuses the site's
  existing `ALBUM_BY_SLUG_QUERY` rather than a new ad hoc query, and fails
  closed: it only returns `ok: true` when the readiness resolver says the
  format is `testReady`. A future Checkout/download endpoint must treat any
  other result as "do not sell/deliver this."
- **`src/commerce/validation.ts`** — pure shape checks for a Stripe Price ID,
  a Stripe Product ID, a unit amount, a currency, an R2 object key, a
  strict-allow-list download filename (safe for `Content-Disposition`
  without escaping), a content type, an extension-vs-content-type check, and
  presigned-URL expiration handling (`PRESIGN_EXPIRATION_BOUNDS`:
  60–900 seconds, `DEFAULT_PRESIGN_EXPIRATION_SECONDS`: 300,
  `resolvePresignExpiration()` clamps out-of-range requests). Shape-only:
  none of these confirm an identifier exists in the live Stripe/R2 account.

### Stripe Product/Price relationship

Each digital `albumFormat` in Sanity optionally references one Stripe Price
(`stripePriceId`, e.g. `price_...`) and, informationally, the Product it
belongs to (`stripeProductId`, e.g. `prod_...`). The Price ID is the only
identifier a future Checkout Session would actually use; the browser never
supplies or overrides it. Products and Prices are created manually in the
Stripe Dashboard (test mode) — nothing in this codebase creates or mutates
them.

### R2's role

Cloudflare R2 holds the private, downloadable album files. The bucket used
in development is private, and every credential in `.env.local` is scoped to
that one bucket. `src/commerce/r2-client.ts` never constructs a public or
custom-domain URL — the only URLs it produces are short-lived, S3-API
presigned GET URLs for one object at a time (`createPresignedDownloadUrl`),
proven end-to-end in Phase 7B (see below). A single harmless dummy ZIP is
uploaded at `albums/the-long-room/the-long-room-test-download.zip`, used by
the diagnostics scripts and clearly marked as development/test data — no
real music has been uploaded.

**A presigned URL is a bearer credential for its lifetime.** Anyone holding
it can use it, and it can be reused (it is not a one-time-download
mechanism) until it expires. This application clamps expiration to 60–900
seconds (default 300) — see `PRESIGN_EXPIRATION_BOUNDS` in
`src/commerce/validation.ts` — well inside R2's own 1-second–7-day allowance.
Shortening the expiration limits how long the *link* works; it does not
prevent someone who already downloaded the file from keeping or sharing that
copy.

**No public or customer-facing download route exists yet** — that is
explicitly deferred to Phase 7C/7D, alongside Checkout and the webhook. The
utilities built in Phase 7B (`getObjectMetadata`, `createPresignedDownloadUrl`)
are groundwork only, exercised today by a CLI diagnostic
(`pnpm commerce:r2-download-test`), never by a web request.

### Sanity mapping

`albumFormat` (`src/sanity/schemaTypes/objects/albumFormat.ts`) gained a
"Digital commerce" field group, visible only when `formatType: "digital"`:
`commerceEnabled`, `stripePriceId`, `stripeProductId`, `unitAmount`,
`r2ObjectKey`, `downloadFilename`, `contentType`, `approxFileSizeBytes`,
`downloadEnabled`, `internalFulfillmentNote`, and
`commerceVerificationStatus`. No credentials, webhook secrets, or presigned
URLs are ever stored in Sanity. Validation uses warnings for an incomplete
prototype setup and hard errors only for contradictions (e.g.
`commerceEnabled` on with no Price ID, or `downloadEnabled` on with no
object key).

**These private fields never reach the browser.** `src/content/normalize/
album.ts` reads them, runs each format through the readiness resolver
server-side, and keeps only the resulting public `commerceReadiness` enum on
the `AlbumFormat` object handed to `PurchasePanel` (a Client Component) —
the Stripe/R2 identifiers themselves are consumed and discarded before that
serialization boundary.

### Test-mode-only status

The Stripe account, product, and price referenced by this foundation are
**test mode only**. `src/commerce/stripe-client.ts` actively rejects a live
secret key outside production. There is no live-payment code path in this
repository.

### Environment variables

All server-only (no `NEXT_PUBLIC_` prefix), see `.env.example`:

| Variable | Purpose |
| --- | --- |
| `STRIPE_SECRET_KEY` | Stripe secret key, test mode (`sk_test_...`). |
| `STRIPE_WEBHOOK_SECRET` | Intentionally empty — no webhook route exists yet. |
| `R2_ACCOUNT_ID` | Cloudflare account ID. |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | Bucket-scoped R2 API token. |
| `R2_BUCKET_NAME` | The private development bucket. |
| `R2_ENDPOINT` | The account's S3-compatible endpoint. |

### Diagnostic commands

```bash
pnpm commerce:diagnose                          # configuration report only — no network call
pnpm commerce:diagnose -- --connect              # adds read-only Stripe/R2 connectivity probes
pnpm commerce:r2-download-test -- --album <slug> --format <id>                # presign + HEAD check, URL withheld
pnpm commerce:r2-download-test -- --album <slug> --format <id> --print-url    # also prints the full presigned URL
pnpm commerce:r2-download-test -- --album <slug> --format <id> --expires 120  # custom expiration (clamped to 60–900s)
```

`commerce:diagnose`'s base report lists, per album format: album slug,
format ID, digital vs. physical, whether commerce is enabled, whether a
Stripe Price looks configured, whether R2 fulfillment looks configured, the
resolved readiness state, and the safe failure reason. `--connect`
additionally authenticates against Stripe (read-only balance retrieve) and
confirms R2 bucket/object access (read-only `HeadBucket`/`HeadObject`) —
object keys are always masked in the output, and no secret value is ever
printed.

`commerce:r2-download-test` proves secure private delivery end-to-end: it
resolves the object through the trusted commerce lookup where possible
(falling back, only for `--album the-long-room --format digital`, to the
known Phase 7A dummy object when Sanity commerce isn't configured yet —
always printed explicitly, never silent), confirms the object exists via a
`HEAD` request, compares configured vs. actual size when available,
generates a short-lived presigned `GET` URL, and prints its expiration and
sanitized filename. The full URL is withheld unless `--print-url` is passed
explicitly — it is a bearer credential and must never be logged, committed,
or stored anywhere by default.

### Phase 7A/7B boundaries

Phase 7A implemented: dependencies, commerce environment configuration,
commerce domain types, Sanity schema additions, GROQ/normalizer updates, the
Stripe and R2 client foundations, the readiness resolver, safe UI readiness
copy, and configuration diagnostics.

Phase 7B implemented: the server-only/CLI-safe module split described above,
the trusted commerce lookup (`getTrustedCommerceFormat`), R2 object metadata
lookup (`getObjectMetadata`), presigned GET URL generation
(`createPresignedDownloadUrl`) with safe `Content-Disposition` handling and
centralized expiration policy, and the `commerce:r2-download-test` CLI proof.

Deferred to a later phase (7C/7D): the Checkout Session endpoint and Stripe
redirect, the webhook route and signature verification, payment
fulfillment, the customer-facing download endpoint, presigned links reaching
a customer, any live payment, and any Product/Price creation or R2
upload/delete through application code.

### Phase 7C: Stripe test Checkout

Phase 7C implements a Stripe-hosted **test-mode** Checkout flow for
`testReady` digital formats. It does **not** implement the webhook, order
fulfillment, or customer download delivery — see
[Phase 7C boundaries](#phase-7c-boundaries) below.

**Browser request contract.** `PurchasePanel` submits exactly this to
`POST /api/checkout` when the selected format's `commerceReadiness` is
`"testReady"`:

```json
{ "albumSlug": "the-long-room", "formatId": "digital" }
```

No pricing, product, R2, or redirect-destination field is ever accepted from
the browser — see the reject list in `src/commerce/checkout-request.ts`
(`.strict()` Zod schema; unknown properties are rejected outright, not
ignored).

**Server flow** (`src/app/api/checkout/route.ts`):

1. Reject non-`application/json` content types and malformed JSON (400).
2. Reject requests from an origin other than the canonical site origin —
   `src/commerce/origin.ts` allows `http://localhost:3000` outside
   production and the configured `NEXT_PUBLIC_SITE_URL` origin otherwise (403).
3. Strictly validate the body shape (400).
4. Run the same trusted commerce lookup Phase 7B built
   (`getTrustedCommerceFormat`) — 404 for an unknown album/format, 409 when
   the format isn't `testReady` (disabled, unconfigured, or physical), 503
   if Sanity itself is unconfigured.
5. Re-fetch the trusted Stripe Price from Stripe and verify it's active,
   test-mode, one-time (not recurring), and that currency/amount/product
   match the trusted Sanity record — see
   `src/commerce/checkout-session.ts`. Any mismatch fails closed (502);
   Stripe being unreachable at all returns 503.
6. Create a Stripe Checkout Session (`mode: "payment"`, quantity fixed at 1,
   the verified Price ID, safe metadata only) and return only its
   Stripe-hosted URL.

**Success and cancel URLs are server-built, never browser-supplied.** The
success URL is fixed to `/purchase/success?session_id={CHECKOUT_SESSION_ID}`
— the `{CHECKOUT_SESSION_ID}` token is Stripe's own template placeholder,
substituted by Stripe at redirect time, never by this application. The
cancel URL is built from the canonical origin plus the trusted (lookup-
verified) album slug: `/albums/<slug>?checkout=cancelled`.

**Why the success redirect is not fulfillment.** `/purchase/success`
(`src/app/purchase/success/page.tsx`) is a Server Component that re-verifies
the Checkout Session server-side via the reusable
`src/commerce/session-verifier.ts` utility before rendering anything —
session ID shape, test mode, `mode === "payment"`, metadata, the trusted
lookup, line-item count, Price ID, currency, and amount must all match. Even
on a fully verified `validPaid` outcome, the page shows no download button,
no presigned URL, and no R2 key — only album title, amount paid, a link back
to the album, and the explicit notice: "Test payment confirmed. Secure
download fulfillment will be connected in the next phase." Reaching this URL
with a valid `session_id` is not, by itself, proof of anything actionable —
fulfillment is intentionally a separate phase (7D), and
`session-verifier.ts` is written to be reused there (e.g. by a future
webhook handler) rather than duplicated.

**Cancel flow.** Stripe redirects a cancelled Checkout back to
`/albums/<slug>?checkout=cancelled`. `PurchasePanel` reads that flag (passed
down from the album page's `searchParams`) and shows a small, non-error
notice — cancellation is not treated as an application error, and the query
parameter never controls where the user is actually redirected (it's read,
not used to build any URL).

**Manual test-card procedure** (test mode only):

1. `pnpm dev`, open `/albums/the-long-room`, select **Digital**.
2. Click **Buy Album** — the button shows a loading state and is
   protected against duplicate clicks while the request is in flight.
3. On Stripe's hosted Checkout, use Stripe's test card `4242 4242 4242 4242`,
   any future expiry, any CVC, any postal code.
4. Confirm redirect to `/purchase/success` and the "Test payment confirmed"
   state.
5. Repeat and click "back"/cancel on Stripe's page instead — confirm return
   to the album with the cancellation notice, no payment recorded.
6. Confirm vinyl/CD formats never enable a Checkout request (Network tab
   shows no `POST /api/checkout` call).
7. Confirm the Stripe Dashboard (test mode) shows the resulting session/
   payment activity, and that livemode is `false` throughout.

No live payment path exists anywhere in this phase — see
[Test-mode-only status](#test-mode-only-status) above, which Phase 7C
inherits unchanged.

### Phase 7C boundaries

Not implemented in Phase 7C, deferred to Phase 7D:

- The Stripe webhook route and `checkout.session.completed` processing
- R2 link generation reaching a customer, and any download button
- Purchase entitlement, an order database, or a customer account
- Email delivery of any kind
- Physical-format checkout, shipping, cart, quantity selection, promotion
  codes, or automatic tax
- Any live payment

### Phase 7D: Stripe webhook and secure digital-download fulfillment

Phase 7D adds a verified Stripe webhook and lets a customer who completed a
**test-mode** Checkout actually download the (dummy) file, without adding a
database, customer accounts, or email.

**Webhook architecture** (`src/app/api/stripe/webhook/route.ts`, `runtime =
"nodejs"`):

1. Reads the exact raw request body via `request.text()` — never
   `request.json()` first, since Stripe signs the raw bytes and re-serialized
   JSON would not match.
2. Verifies the `Stripe-Signature` header against `STRIPE_WEBHOOK_SECRET`
   using the Stripe SDK's own `webhooks.constructEventAsync`
   (`src/commerce/webhook-verify.ts`) — a missing/invalid signature is
   rejected (400) before any event data is trusted; a missing/malformed
   webhook secret or an unreachable Stripe client fails safely (503) rather
   than ever accepting an unverified event.
3. For `checkout.session.completed` and
   `checkout.session.async_payment_succeeded`, re-verifies the referenced
   Session **directly against Stripe** using the same
   `verifyCheckoutSession` (Phase 7C) the success page and download endpoint
   use — the event payload's own fields (amount, metadata, status) are never
   trusted, only its Session ID is used to re-fetch the truth.
4. For `checkout.session.async_payment_failed`, no verification or
   fulfillment eligibility is granted — a sanitized development log only.
5. Any other event type is safely ignored with a fast `200`.
6. The response is always a fast `2xx` for anything safely handled or safely
   ignored, and the route never redirects or exposes a stack trace.

**Why the webhook does not perform fulfillment.** This route makes no
irreversible local mutation — it does not send email, upload/move/delete an
R2 object, or persist anything — so re-running it for the same event (or a
genuine Stripe retry) is harmless by construction. There is deliberately no
event-id deduplication table: durable dedup requires a persistent store,
which is out of scope for this phase (see "What this means in practice"
below). The webhook's job here is limited to *verified, sanitized logging*
of what Stripe says happened — actual fulfillment happens later, on demand,
when the customer clicks **Download Album**, which independently
re-authorizes from scratch.

#### V1 Session-based entitlement model

**There is no order database in this phase.** The Stripe Checkout Session
itself is the only entitlement record:

- `POST /api/download` accepts only `{ sessionId }`. Every call
  independently re-verifies that Session against Stripe and re-resolves the
  trusted Sanity commerce record — see
  `src/commerce/download-authorization.ts`'s `authorizeDigitalDownload`,
  which never trusts a prior verification (not the webhook's, not an
  earlier call to itself, not the success page's).
- A **paid** Session for a `testReady` digital format is, by itself,
  sufficient authorization for a short-lived download link — for as long as
  that Session and its underlying Sanity commerce configuration remain
  valid and unchanged.

**What this means in practice** (documented here deliberately, not glossed
over):

- The application has no independent, long-term purchase history — nothing
  is recorded anywhere outside Stripe's own Dashboard.
- There is no account-based redownload — there are no customer accounts.
- There is no email recovery link — no email is ever sent.
- **The same valid paid Checkout Session can be used to request more than
  one short-lived download link**, for as long as that Session stays valid.
  This is not a one-time-use entitlement, and the UI does not claim it is.
- Webhook processing is verified and safe, but produces no durable local
  fulfillment record — there is nothing in this application a customer
  support request could look up by order number.

None of this is a placeholder oversight to be silently relied on — it is the
explicit, intentional scope of a V1 that has no database. A durable order
table, real entitlements, and account-based access are future work.

**Fulfillment authorization** (`authorizeDigitalDownload(sessionId)`,
`src/commerce/download-authorization.ts`) re-derives everything from the
Session ID alone, in order: validates the Session ID's shape; re-verifies
the Session via `verifyCheckoutSession` and requires `validPaid`;
independently re-resolves the trusted Sanity commerce record for the
Session's `albumSlug`/`formatId` (which, by construction, only resolves
`ok: true` for a digital, commerce-enabled, download-enabled, verified,
`testReady` format — see `src/commerce/readiness.ts`); re-checks the
resolved Price's amount/currency against what the Session was actually
charged; issues an R2 `HEAD` request for the private object and requires it
to exist, and compares its returned content type (and, when available, its
size) against the trusted Sanity configuration. Any mismatch anywhere in
this chain fails closed with a sanitized reason — see the
`DownloadAuthorizationFailureReason` union in that file for the full list.

**Download endpoint** (`POST /api/download`,
`src/app/api/download/route.ts`, `runtime = "nodejs"`):

- Accepts exactly `{ sessionId }` — no album slug, format ID, object key,
  filename, or expiration. `src/commerce/download-request.ts`'s `.strict()`
  schema rejects any other property outright.
- Requires `application/json` and the canonical same-origin check (same
  `src/commerce/origin.ts` Phase 7C built).
- Calls `authorizeDigitalDownload`, then — only on success — generates a
  short-lived presigned R2 URL via the existing
  `createPresignedDownloadUrl` (Phase 7B), using the application's existing
  filename/content-type safety helpers and default ~300-second expiration
  policy. The browser cannot choose an expiration.
- Responds with `{ downloadUrl, expiresAt, filename }` only — never a raw
  R2 key, never Stripe internals — and sets `Cache-Control: no-store` on
  every response, success or failure.
- Is POST-only by design: a GET endpoint with the Session ID (or worse, a
  download URL) in the query string would leak through browser history,
  proxy/server access logs, and `Referer` headers.

**Signed-URL bearer-token limitation**, inherited unchanged from Phase 7B:
the presigned URL is a bearer credential for its lifetime — anyone holding
it can use it, and it is reusable (not single-use) until it expires. The
Download Album UI never claims otherwise.

**Success-page UI** (`/purchase/success` + `DownloadAction`,
`src/components/purchase/DownloadAction.tsx`): for a `validPaid` verified
Session, the server-rendered page passes only the Session ID — already
public in the page's own URL, nothing more sensitive — to a small Client
Component. That component shows a loading state, blocks duplicate clicks,
`POST`s to `/api/download` on click, and on success navigates the browser to
the returned temporary URL and displays the filename and an expiry notice.
No presigned URL or object key is ever embedded during server rendering or
placed in props/HTML ahead of the click. A failed authorization/presign
attempt shows a sanitized, retryable error. A customer may click **Download
Album** again at any time the Session remains valid and paid — the UI
explicitly invites this rather than pretending the link is single-use. An
unpaid/invalid Session never renders the Download Album action at all.

**Duplicate webhook behavior.** Stripe may redeliver the same event, and a
customer/developer may manually replay one from the Dashboard or the Stripe
CLI. Because the webhook performs no mutation, redelivery just re-runs the
same safe, read-only verification and returns `200` again — there is no
"already processed" state to conflict with. This is intentionally different
from typical webhook advice to deduplicate by event ID; that pattern
requires a persistent store this phase does not have, and is explicitly
deferred rather than faked.

### Phase 7D boundaries

Not implemented in Phase 7D, and out of scope until a durable order
database exists:

- Live-mode payments of any kind
- Customer accounts or account-based purchase history
- Email delivery, including resend-download emails
- A full order database or durable, persistent entitlement records
- Durable webhook event-id deduplication (requires a persistent store)
- Shopping cart, quantity selection, physical-product fulfillment, shipping
- Refund automation, tax automation
- Permanent (non-expiring) download URLs, or a public R2 bucket

### Phase 7E: hardening and deployment readiness

Phase 7E is a hardening pass over the working test-mode Checkout/webhook/
download system built in Phases 7A–7D — no new payment surface, no database,
no live activation. It exists to make that system safe to deploy and, later,
to point at live Stripe/R2 resources.

#### Threat review

| Threat | Classification | Response |
| --- | --- | --- |
| Automated Checkout Session creation abuse | Needed improvement | Rate limiting (below) |
| Repeated download-link generation | Needed improvement | Rate limiting (below) |
| Foreign-origin requests | Already mitigated (Phase 7C) | Unchanged |
| Forged Session IDs | Already mitigated (Phase 7C/D) | Unchanged — shape check + live Stripe retrieval |
| Shared paid Session IDs | Accepted V1 limitation | Documented; partially bounded by download rate limiting and short link expiry |
| Webhook replay | Already mitigated (Phase 7D) | Unchanged — no mutation, safe to re-run |
| Duplicate webhook events | Already mitigated (Phase 7D) | Unchanged |
| Malformed or oversized request bodies | Needed improvement | Body-size ceilings (below) |
| Stripe API outages | Needed improvement | Error classification + retryable webhook 503s (below) |
| R2 outages | Already mostly mitigated | `r2Unavailable` → 503, unchanged |
| Sanity outages | Already mitigated | `sanityUnconfigured` → 503 in Checkout; fulfillment fails closed |
| Stale commerce configuration / price changes after purchase | Needed improvement | Historical Price policy (below) |
| R2 object replacement | Accepted V1 limitation, partially mitigated | Content-type/size checks catch gross replacement, not a sophisticated same-shape swap |
| Customer privacy in URLs and logs | Needed improvement | Logging utility + cache/privacy headers (below) |
| Search-engine indexing of purchase pages | Already mitigated (Phase 7D) | `robots: noindex` on `/purchase/success`, unchanged |
| Browser caching of payment or download responses | Needed improvement | Explicit `Cache-Control: no-store` everywhere, confirmed/extended (below) |

#### Request hardening

`/api/checkout`, `/api/download`, and `/api/stripe/webhook` all now:

- Reject a request whose `Content-Length` exceeds a fixed ceiling (4 KB for
  the tiny JSON bodies Checkout/download accept, 64 KB for webhook payloads
  — see `src/commerce/request-limits.ts`) before any parsing or
  verification work, with `413`. A request with no `Content-Length` header
  falls through to normal parsing rather than being blocked outright — this
  application's strict, tiny schemas and Node's own limits already bound
  that case.
- Keep rejecting unknown JSON properties outright (`.strict()` Zod schemas,
  unchanged from Phase 7C/D).
- Are POST-only — Next.js Route Handlers return `405` automatically for any
  HTTP method without a matching export, so GET/PUT/PATCH/DELETE were
  already structurally incapable of triggering these mutations.
- Return a consistent `{ error: "..." }` JSON shape on every failure path.
- The webhook route still never parses JSON before signature verification
  — the raw-body read and signature check are unchanged from Phase 7D.

No request-parsing library was added — the size check is a header
comparison, not a streaming byte-count enforcement.

#### Rate limiting

A lightweight, in-process limiter (`src/commerce/rate-limit.ts`) applies to
Checkout creation and download-link generation:

- Checkout: 10 attempts per 10 minutes per client.
- Download: 20 attempts per 10 minutes per client (a legitimate customer
  may reasonably click **Download Album** a few times).
- Exceeding the limit returns `429` with a `Retry-After` header (seconds
  until the window resets) and `Cache-Control: no-store`.
- The Stripe webhook is deliberately **not** rate-limited — Stripe's own
  retry behavior must never be blocked by this application.
- The per-client key is a truncated one-way hash of the best-available
  client IP header (never the raw IP, never logged) — see
  `getClientIdentifier`.

**This is not globally consistent across multiple serverless instances.**
Counters live in each process's memory only; a client whose requests land
on different instances (common in serverless/multi-region deployment) can
exceed the stated limit by roughly a factor of the instance count. That
tradeoff was judged acceptable for a small artist website's traffic — it
still meaningfully slows a single-instance bot loop and costs nothing to
operate. Introducing Redis/Upstash/a database solely to make this globally
consistent was judged not worth the operational cost at this scale; if
traffic ever justifies it, `checkRateLimit`'s call sites are the only place
that would need to change.

#### Checkout idempotency decision

Rapid duplicate submissions are already blocked client-side (`PurchasePanel`
disables the button while a request is pending), but a network-layer retry
of the same logical request could still reach the server twice. Every
Checkout Session creation now passes a Stripe idempotency key
(`buildCheckoutIdempotencyKey`, `src/commerce/checkout-session-core.ts`)
derived from the same privacy-conscious client hash the rate limiter uses,
the trusted album slug and format ID, and a 10-second time bucket. A
network retry of the same request within that window collapses into the
same Stripe Session instead of creating a second one. The key is
deliberately **not** static per album/format — Stripe caches idempotency
keys for 24 hours, and a static key would hand a second, different customer
the first customer's Checkout Session. It is also never accepted from the
browser; the key is computed entirely server-side.

#### Historical Price policy

**Policy B was chosen** (see the task's own framing of Policy A vs. Policy
B): a Checkout Session that was genuinely paid remains verifiable and
fulfillable even after the Sanity-configured Price, amount, or Product for
that format later changes — as long as the album/format still permits
digital fulfillment *right now*.

Before this phase, `verifyCheckoutSession` re-compared a Session's charged
price/amount/currency against the **current** trusted Sanity mapping on
every call (including the success page and every download request) — this
was Policy A, and it meant a legitimate past purchase would start failing
verification the moment a price changed in Sanity, with no way to redownload
a paid album's file. `src/commerce/session-verifier.ts` now only checks that
a Session's own Stripe-recorded fields are **internally consistent** (its
line item's price accounts for its own charged amount/currency) — it no
longer looks at Sanity's current price at all. The comparison against
Sanity's current mapping still happens exactly once, where it actually
matters: at Checkout Session **creation** time
(`src/commerce/checkout-session-core.ts`'s `verifyTrustedStripePrice`,
unchanged). After that, a Session Stripe's own API confirms is real
(retrieved using this application's own secret key) is trusted on its own
authority for what it charged — it cannot have been forged without that
same secret key.

What *is* still re-checked fresh on every fulfillment attempt
(`src/commerce/download-authorization.ts`) is whether the album/format
**currently** permits digital fulfillment: still digital, still
commerce-enabled, still download-enabled, and its R2 object still exists
and matches its own current configuration. A price change never blocks a
historical redownload; disabling the format or removing its file does.

#### R2 object integrity policy

In addition to the existing object-existence, content-type, and
configured-size checks, `authorizeDigitalDownload` now also:

- Rejects a zero-byte object outright.
- Rejects an object larger than a generous 2 GiB backstop
  (`MAX_REASONABLE_DOWNLOAD_OBJECT_BYTES`, `src/commerce/validation.ts`) —
  not a real-world size expectation, just a guard against an object key
  accidentally pointing at the wrong file.

**ETag is deliberately not used as an integrity signal.** For a
multipart-uploaded object (common for anything beyond a small single-PUT
upload), R2/S3's ETag is not a simple MD5 of the file content — treating it
as a checksum would be actively misleading. This is a shape/plausibility
policy (does an object exist, is it the expected type, is its size in the
right ballpark), not a cryptographic integrity guarantee.

**Before uploading the real album ZIP for launch** (see the launch
checklist below), the operator should independently verify the file
(checksum it locally, confirm it opens and plays correctly, confirm the
track listing matches what's advertised) *before* uploading — this
application's automated checks can catch "wrong file/size/type," not "right
file but corrupted audio."

#### Webhook resilience

Response-code policy is now deliberate (`src/app/api/stripe/webhook/route.ts`):

- A successfully handled or safely-ignored event returns a fast `2xx`.
- An invalid/missing signature still returns `400` (Stripe does not retry
  `4xx` responses).
- Missing/invalid webhook configuration still returns `503`.
- **New in this phase:** if the webhook's own re-verification call to
  Stripe fails for a *transient* reason (network/API/rate-limit trouble,
  classified via `classifyStripeError` — see below), the route now returns
  a retryable `503` instead of silently swallowing the failure as a false
  `200` acknowledgement. Previously, any re-verification failure — genuine
  Stripe outage or not — was logged and acknowledged with `200`, which
  would have caused a real outage to be missed rather than retried.
- A **permanent** business-state mismatch (bad metadata, live-mode session,
  wrong Checkout mode, internal amount/currency inconsistency) still
  returns `200` — retrying those would never change the outcome, and
  Stripe would otherwise keep retrying for up to three days for no benefit.
- The webhook still never presigns an R2 URL or performs any mutation —
  unchanged from Phase 7D.

**Improved Stripe error classification**
(`src/commerce/stripe-errors.ts`, `classifyStripeError`) distinguishes a
transient Stripe SDK error (`StripeConnectionError`, `StripeAPIError`,
`StripeRateLimitError`) from a permanent one (`StripeInvalidRequestError`,
e.g. "no such Session"/"no such Price") and is now used consistently by
`session-verifier.ts` (Session retrieval) and `checkout-session-core.ts`
(Price retrieval and Session creation) — previously these callers treated
every caught error the same way, which could report a transient network
blip as if the target simply didn't exist.

#### Logging and correlation

`src/commerce/log.ts` adds a small structured logging utility used by all
three commerce routes: a per-request correlation ID (`generateRequestId`,
`crypto.randomUUID()`), an operation name, a safe outcome string, and
optional masked Session/Event IDs, album/format slugs (not sensitive —
already public URL segments), a sanitized failure category, and duration.
Every field is safe to print by construction — there is no field for a
secret, a signature, a Checkout URL, a presigned URL, a full email address,
an R2 object key, or a raw Stripe object. Session and Event IDs are always
passed through `maskIdentifier` before logging (e.g.
`cs_test_abc…f00d`), so a full Session ID is never printed. Production and
development logs use the same fields — a single concise line, prefixed
`[commerce]` or `[commerce:dev]`.

#### HTTP caching and privacy headers

- `POST /api/checkout`, `POST /api/download`, and `POST /api/stripe/webhook`
  all set `Cache-Control: no-store` on every response, success or failure
  (the download and checkout routes already did this in Phase 7C/D; the
  webhook route gained it in this phase).
- `/purchase/success` gains `Cache-Control: private, no-store` and
  `Referrer-Policy: same-origin` via `next.config.ts`'s `headers()`, on top
  of its existing page-level `robots: { index: false, follow: false }`
  metadata (Phase 7D, unchanged) — no sitemap exists in this codebase, so
  there is nothing to exclude a payment page from.
- **Decision: the Session ID is not scrubbed from the visible URL via
  `history.replaceState`.** This was considered — `DownloadAction` already
  receives the Session ID as a prop independent of the URL, so scrubbing
  would not break its ability to authorize a download. It was rejected
  because this page explicitly promises "you can request a new [download]
  link anytime while this purchase remains valid" — a customer reloading
  the page (very plausible: closing and reopening a tab, following a saved
  link) would lose that ability if the URL no longer carried `session_id`,
  directly contradicting the app's own promise. The actual privacy exposure
  this would guard against is narrow: the page has no outbound external
  links today (`Referrer-Policy: same-origin` above already prevents a
  Referer leak to any that are added later), and the URL is otherwise only
  visible to the customer's own browser history and this application's own
  server logs (which already never log it — see "Logging and correlation").

#### Success-page privacy and UX

Audited against the Phase 7E checklist: exactly one `<h1>` per state (never
both a success and an error heading), all controls are native
`<button>`/`<a>`/`<Link>` elements (keyboard-operable by default, and
`:focus-visible` styling is already global — see `src/app/globals.css` —
unchanged in this phase to avoid an unrelated visual change), the
`DownloadAction` loading state sets `aria-busy` and disables the button
while pending, and its error message uses `role="alert"`/`aria-live="polite"`.
No customer email, no Session ID, and no raw Stripe object are ever
rendered as visible text. Copy makes no claim of a permanent order history
and no "one-time download" claim (Phase 7D copy already said "request a new
one anytime while this purchase remains valid" — unchanged). **New in this
phase:** after two consecutive failed download attempts, the error message
adds a link to `/contact` so a customer whose download keeps failing has a
clear next step instead of an indefinite retry loop.

#### `pnpm commerce:preflight`

A new read-only, non-mutating diagnostic (`scripts/commerce-preflight.ts`)
for pre-deployment/pre-launch gating:

```bash
pnpm commerce:preflight -- test
pnpm commerce:preflight -- live
```

> The mode is a bare word, not a `--mode` flag. The Sanity CLI now rejects
> unknown flags before an exec'd script starts, so the original
> `-- --mode test` form fails with `Nonexistent flag: --mode`. The script
> still accepts `--mode test` for the day flag passthrough returns; nothing
> else about the diagnostic changed.

It reports (never printing a secret, a full key, a full site URL, a Price
ID, an R2 object key, or a presigned URL): the runtime environment; whether
the site URL is configured and valid for the requested mode; the configured
Stripe key's mode; whether the webhook secret is configured and
shape-valid; whether R2 configuration is complete and the bucket is
reachable; Stripe's own authenticated `livemode` and whether it's
consistent with the configured key and requested mode; and, per relevant
album format, live re-verification of its Stripe Price (active, correct
mode, amount/currency match) and its R2 object (exists, plausible size,
correct content type). `--mode test` checks specifically the known
`the-long-room`/`digital` reference article; `--mode live` iterates every
commerce-enabled digital format and additionally warns if a filename or
object key still looks like `test`/`dummy`. It ends with a blocking-reasons
list, a warnings list, and an overall `READY`/`BLOCKED` status, exiting
`1` when blocked — usable as a manual (not automated-deploy) gate. This is
`commerce:diagnose`'s live-connectivity, launch-focused sibling, not a
replacement for it.

#### Environment and deployment documentation

See `.env.example` for the full local/preview/production breakdown,
variable ownership, rotation procedure, restart requirements, and why test
and live Stripe objects have different IDs and why preview/production
webhook endpoints need separate signing secrets.

#### Deployment behavior review

Confirmed by inspection and by the validation commands below:

- `src/app/api/checkout/route.ts`, `src/app/api/download/route.ts`, and
  `src/app/api/stripe/webhook/route.ts` all explicitly declare
  `export const runtime = "nodejs"` — required for raw-body webhook
  signature verification and for the Stripe/AWS SDKs, and explicit so a
  future refactor can't silently default them onto the Edge runtime.
- No signed URL is ever generated at build time or embedded in a
  statically-generated page — `createPresignedDownloadUrl` is only ever
  called inside a request-time Route Handler.
- The large album ZIP is served directly from R2 via a presigned URL the
  customer's browser fetches independently — this application's own server
  never proxies or streams the file body, so its own route timeout is
  irrelevant to download size/duration.
- Public marketing pages remain statically optimized (`○` in the `next
  build` route table); `/albums/[slug]`, `/api/checkout`, `/api/download`,
  `/api/stripe/webhook`, and `/purchase/success` remain dynamic (`ƒ`) —
  confirmed on every `pnpm build` run in this and prior phases.
- Every commerce env reader in `src/commerce/env.ts` is non-throwing;
  `pnpm build` succeeds with commerce fully configured, with commerce
  variables entirely absent, and with the webhook secret specifically
  absent (see "Verify" below) — a missing/incomplete commerce
  configuration never breaks a marketing page, and a commerce action
  attempted against incomplete configuration fails with a sanitized `503`,
  never a crash.

### Phase 7E boundaries

Not implemented in Phase 7E, and deliberately not carried out even though
this phase touches deployment readiness:

- Live-mode payments, real album uploads, or any automatic creation/
  modification of a live Stripe Product/Price or an R2 object
- Customer accounts, an order database, email fulfillment
- Physical checkout, shipping, tax automation, refund automation
- DRM, permanent (non-expiring) download links, public R2 access
- A custom card form, Stripe Elements, a cart, subscriptions
- A shared/distributed rate-limit store (Redis/Upstash/a database) — the
  in-process limiter's single-instance limitation is accepted and
  documented above, not solved

### Accepted V1 limitations (carried forward, honestly)

These are the same limitations Phase 7D introduced, restated here because
Phase 7E's hardening does not remove them — and deliberately does not
introduce a database merely to remove them, per this phase's own
instructions, absent a clear security/correctness blocker:

- A paid Stripe Session **is** the entitlement — there is no separate order
  record.
- A customer (or anyone holding a valid paid Session ID) can request
  multiple temporary download links from that one Session, bounded only by
  the download rate limit added in this phase.
- There is no account-based purchase history.
- There is no durable local order record — Stripe's own Dashboard is the
  only durable record of what was purchased.
- There is no email recovery or resend-download feature.
- There is no durable webhook-event deduplication (requires a persistent
  store this phase does not add).
- A signed R2 URL is a temporary bearer credential, not a one-time link —
  anyone holding it before it expires can use it, and using it does not
  invalidate it early.
- A customer can retain and copy a file they've downloaded — nothing in
  this system, or reasonably addable to it, prevents that after the fact.
- Stripe remains the authoritative payment record for this application.

## Individual-track commerce (Phase 11A)

Phase 11A. The content model, trusted server lookups, and selection UI for
buying **one track** or **several tracks** from an album, alongside the
existing full-album purchase. **No track payment and no track download exist
yet** — see [Phase 11A boundaries](#phase-11a-boundaries).

### The hybrid model

The site sells music two ways, and the two are stored and delivered
differently on purpose.

| | Full album | Individual track |
| --- | --- | --- |
| Stripe | One Price for the album | One Price per track |
| Private R2 object | One **ZIP** | One **audio file** |
| Contains | FLAC + MP3 versions, artwork, liner notes, credits, extras | The single audio file, nothing else |
| Example key | `albums/the-long-room/the-long-room-full-album.zip` | `albums/the-long-room/tracks/01-first-track.flac` |
| Delivery | Presigned URL to the ZIP | Presigned URL to the audio file |

**Artwork, liner notes, credits, and README extras belong only in the
full-album ZIP.** A track purchase delivers audio and nothing else.

### Why there are no per-track ZIPs

A ZIP per track would mean a second copy of every song plus duplicated
artwork in the bucket, all of which has to be rebuilt and re-uploaded
whenever the artwork or the master changes. The audio file *is* the product
for a single, so it is stored once and served directly.

### Why no ZIP is generated at runtime

Building an archive per purchase would mean streaming several hundred MB
through the application, holding it somewhere while the customer downloads
it, and re-doing that work on every retry — for a package the customer did
not ask for. A multi-track purchase instead produces **one Download button
per purchased track**, each resolving to that track's own private object.

### V1 limits

- **One album per purchase.** Tracks from different albums cannot be
  combined; there is no cross-album cart.
- **No persistent cart.** The selection lives in React state for the life of
  the page. Nothing is written to `localStorage`, a cookie, or the server,
  and there are no customer accounts or saved purchases.
- **Album and tracks are mutually exclusive.** One Checkout Session is
  either the full album or a set of tracks, never both.
- **No bundle discounts**, no automatic substitution of the album price when
  a customer selects most of the tracks, and no separate card-processing
  surcharge.

### Stable track identity

Every track carries a required, slug-shaped **ID** (`t01`, `first-track`).
It is the track's permanent identity: the featured preview links to it, and
an individual purchase is recorded against it.

It survives track reordering, retitling, description changes, and preview
replacement, because it is an explicit field rather than an array position.
Duplicate IDs are rejected by Studio validation, and — belt and braces —
the server-side resolver refuses to sell **any** copy of a duplicated ID,
because a duplicate makes the purchase mapping ambiguous.

Reordering an album in Sanity therefore cannot silently move a purchase, a
selection, or a download onto a different song.

### Track commerce fields

Under **Individual sale** on each track:

| Field | Notes |
| --- | --- |
| Sell this track individually | Off by default. Most tracks stay album-only, and that is fine. |
| Stripe Price ID | `price_...`. Required while individual sale is on. |
| Stripe Product ID | `prod_...`, optional and informational. |
| Expected unit amount | Minor units, e.g. `149` for $1.49. |
| Currency | `usd`. Must match every other track on the album. |
| Private track audio object key | The full-quality private audio file. **Not** the preview clip, **not** a ZIP. |
| Download filename | e.g. `01 - First Track.flac`. Extension must match the audio type. |
| Audio type | FLAC or MP3. |
| Approximate file size | Optional, informational. |
| Download enabled | Requires the object key, filename, and type. |
| Commerce verification status | A maintainer has confirmed the Price and the file. |
| Internal fulfillment note | Never shown publicly. |

Authoring validation distinguishes two cases deliberately: an **unfinished**
setup (a track switched on whose object key is not filled in yet) is a
warning, while an **unsafe or contradictory** one (a traversing key, a `.mp3`
filename on a FLAC track, download enabled with no object, a ZIP key on a
track) is an error. No credential, presigned URL, or public URL field exists
anywhere in the schema.

### Supported paid audio formats

**One paid file per track**, in one of two formats:

| Content type | Extension |
| --- | --- |
| `audio/flac` | `.flac` |
| `audio/mpeg` | `.mp3` (320 kbps) |

FLAC is the lossless default; MP3 is allowed because a 320 kbps single is a
legitimate, much smaller product. WAV is deliberately excluded for singles
(no advantage over FLAC at a far larger size), though it remains allowed for
a full-album download. There is **no per-track format selector** in V1: the
Sanity document decides which file that track delivers. The full-album ZIP
may still contain both FLAC and MP3 versions.

### Public and private data separation

The split mirrors the album-format commerce layer exactly.

**Public** (`PublicTrackCommerce`, reaches the browser): whether the track is
individually purchasable, its readiness state, and its display amount,
currency, and formatted price. Prices are public — they are printed on the
page — but the server never trusts one coming back.

**Private** (`TrustedTrackCommerce`, server-only): Stripe Price and Product
IDs, the R2 object key, the download filename, the content type, the file
size, the internal note.

`toPublicTrackCommerce` builds the public object field-by-field from an
explicit list, so a new private field cannot leak by being forgotten. The
trusted lookups live behind `src/commerce/track-lookup.ts`, which carries the
`server-only` guard — importing it from a Client Component fails the build.

### What the browser may send

Only `albumSlug` and `selectedTrackIds`. Never a price, a total, a currency,
a Stripe Price or Product ID, an object key, a filename, a content type, a
file size, an album or track title, or any claim of eligibility. The server
re-resolves all of it from published content.

### Readiness and the trusted resolvers

`resolveTrackCommerceReadiness` is pure — no network, no throw — and returns
one of `unavailable`, `incomplete`, `invalid`, `testReady`, or `liveReady`
plus a safe reason that never contains a private value. `liveReady` is
modeled but unreachable: live Stripe activation has not happened, so a fully
configured track is `testReady`, which is why a configured track blocks a
*production* launch.

Two guarded server functions build on it:

- `getTrustedTrackCommerce(albumSlug, trackId)` — one track.
- `resolveTrustedTrackSelection(albumSlug, selectedTrackIds)` — a selection.
  Requires a non-empty, duplicate-free selection of at most **25** tracks
  (the largest album in the catalogue has 11); every track must exist on that
  album and be `testReady`; every track must share one currency; the total is
  summed in integer minor units and an unsafe sum is refused. The result is
  ordered by the **album's** track order, not the request's.

Both fail closed. A non-`ok` result means "do not sell this" and no caller
may build a fallback around one. Neither contacts Stripe or R2.

### Selection UI

When an album has at least one `testReady` track, the purchase panel offers
a choice: **Buy Full Album** or **Select Individual Tracks**. The full-album
mode is untouched by this phase — same format selector, same Stripe test
Checkout, same ZIP fulfillment.

Individual-track mode lists every track. Eligible tracks get a native
checkbox with a real label inside a `fieldset`/`legend`; ineligible tracks
stay visible, carry no control, and say "Album only" or "Not yet available
separately". The count and running total update in a polite live region.
Continue is disabled with an empty selection and, in this phase, only states
that track checkout is not connected yet.

Selecting tracks never touches preview playback, and playing a preview never
changes the selection — the two live in different components and share no
state. Switching modes cannot start a payment.

### Price presentation

Prices are held and added as **integer minor units** and formatted once, at
the display boundary, with `Intl.NumberFormat`. A missing amount displays as
"Price TBA" or no total — never `$0.00`. A mixed-currency selection shows no
total and would be refused by the trusted resolver. The displayed total is
informational; the server's own resolution is authoritative. No tax,
discount, or processing surcharge is added anywhere.

### Track diagnostic

```bash
pnpm commerce:diagnose-tracks            # configuration only, no network
pnpm commerce:diagnose-tracks -- connect # adds bounded read-only R2 HEAD probes
```

The connectivity argument is the bare word `connect`, not `--connect`: the
Sanity CLI that runs these scripts rejects unknown `--flags` before the
script starts, which is why `pnpm audio:diagnose -- check` and
`pnpm content:preflight -- production` take the same form. (`pnpm
commerce:diagnose -- --connect`, documented above for the album-format
diagnostic, hits exactly this and fails at the CLI — a pre-existing
mismatch in that older script, untouched by Phase 11A.)

Reports per track: album slug, track ID, a bounded label, whether individual
sale is on, whether a Stripe Price and a private audio object are configured,
download enabled, amount configured, currency, audio type, verification,
readiness, and a safe reason. It **never prints** a full Stripe ID, an object
key, a private filename, an internal note, or a secret; object keys are
masked even in connectivity mode. The default mode needs no track files to
exist — an album with no individual sales reports every track as
`unavailable`, which is the expected state today.

### Test-audio workflow for paid tracks

Do this *after* Phase 11A, when you want to exercise the flow. Two harmless
files are enough.

1. **Generate two harmless audio files.** `pnpm audio:test-clip` produces a
   generated tone; convert to `.flac`/`.mp3` or use any dummy audio you own.
   Never use real copyrighted music, and never reuse the public preview clip
   as the paid asset — the preflight blocks that in every mode.
2. **Upload them to the private R2 bucket** by hand:
   `albums/the-long-room/tracks/01-test-track.flac` and `02-test-track.flac`
   (or the MP3 equivalents). Nothing in this repository uploads automatically.
3. **Record the content type** (`audio/flac` or `audio/mpeg`).
4. **Record the byte size** of each object.
5. **Create two Stripe test Products and Prices**, one per track.
6. **Enter the mappings in Sanity** under each track's Individual sale group.
7. **Publish** the album.
8. **Run `pnpm commerce:diagnose-tracks`.**
9. **Confirm `readiness=testReady`** for both tracks.

Generated or borrowed audio is git-ignored (`/test-audio/`); real artist
audio must never be committed.

### Phase 11B: single and multi-track Checkout

Phase 11B. Selecting tracks now creates a real Stripe **test-mode** Checkout
Session. Payment works; **delivery does not** — per-track downloads are Phase
11C, and nothing in this phase presigns an R2 URL or exposes a download
control.

#### Flow

```
Album page → Select Individual Tracks
  → browser POSTs { albumSlug, selectedTrackIds } only
  → server checks origin, body size, rate limit, and request shape
  → resolveTrustedTrackSelection() resolves the selection from published content
  → every selected track's Stripe Price is retrieved and verified
  → one Checkout Session is created with one line item per track
  → Stripe-hosted Checkout shows the selected tracks
  → success → /purchase/success?session_id=…
  → server re-verifies the finalized Session and every line item
  → success page lists the purchased tracks — no download yet
```

#### Request contract

`POST /api/checkout/tracks` accepts exactly:

```json
{ "albumSlug": "the-long-room", "selectedTrackIds": ["t01", "t02"] }
```

A dedicated route rather than a widened `/api/checkout`: the full-album
contract's strictness is load-bearing, and two small strict schemas are safer
than one permissive union. The album route is unchanged by this phase.

The schema is `.strict()`, so a body carrying `unitAmount`, `total`,
`currency`, `stripePriceId`, `stripeProductId`, `r2ObjectKey`,
`downloadFilename`, `contentType`, `quantity`, `successUrl`, `cancelUrl`, or
`mode` is **rejected**, not ignored. Duplicate IDs are rejected rather than
de-duplicated — a request to buy the same track twice is a bug, and quietly
buying something different would be worse than refusing.

Also enforced: `application/json`, the existing 4 KB body ceiling, the
canonical-origin check, and the same `CHECKOUT_RATE_LIMIT` bucket the album
route uses (switching purchase kind must not grant a second allowance).

| Status | Meaning |
| --- | --- |
| 400 | Invalid request shape, JSON, or content type |
| 403 | Origin not allowed |
| 404 | Album or a selected track not found |
| 409 | Selection not sellable (not ready, mixed currency, unsafe total) |
| 413 | Body too large |
| 429 | Rate limited |
| 502 | Stripe failure or a Price that disagrees with trusted content |
| 503 | Stripe or the CMS unavailable |

#### Same-album boundary

A Session contains tracks from exactly one album. There is no cross-album
cart, no persistent cart, and no Session mixing the full-album Price with
track Prices — album and tracks stay mutually exclusive purchase modes.

#### Trusted server selection

The route never queries Sanity directly. `resolveTrustedTrackSelection`
remains authoritative for track titles, amounts, currency, Stripe Price and
Product IDs, and eligibility. The client's display order is ignored: line
items follow the **album's** track order, and the total is summed server-side
in integer minor units.

Every selected Price is then retrieved from Stripe and checked for existence,
active status, mode match, one-time (non-recurring) type, currency, unit
amount, and — when configured — Product. Any failure fails the **whole**
Checkout: a track is never silently dropped from a purchase. Two tracks
pointing at the same Stripe Price is rejected outright rather than merged,
since that always means a copy-pasted Price ID in content.

#### Multi-line Session

One line item per track, `quantity: 1`, not adjustable. Shipping, tax
automation, promotion codes, subscriptions, and invoice creation are all left
off. Customer email is collected by Stripe's hosted page.

Metadata carries only `purchaseKind=tracks`, `albumSlug`,
`commerceSchemaVersion`, `trackCount`, `trackIdsComplete`, and — while the
joined list fits Stripe's 500-character per-value limit — `trackIds`. Never an
R2 object key, private filename, content type, file size, expected total, or
secret. **Finalized line items retrieved from Stripe, not this metadata, are
authoritative for what was bought.**

#### Idempotency

The key is `checkout:tracks:<clientKey>:<albumSlug>:<sorted track ids>:<10s
bucket>`. Sorting means selecting the same tracks in a different click order
produces the same key, so a double submission collapses; the time bucket
means a genuine later purchase still creates a fresh Session. The purchase
kind is in the key so a track purchase can never collide with an album
purchase of the same album. The browser never supplies a key.

#### Cancellation

Cancelling returns to `/albums/<slug>?checkout=tracks-cancelled`, which shows
a track-specific notice distinct from the full-album one, and reopens the
panel in track mode.

**Known V1 limitation:** the selection is **not** restored after
cancellation. It was never persisted — no `localStorage`, no cookie, no
server state — so returning from Stripe presents an empty selection and the
customer re-picks their tracks. Restoring it would mean persisting a cart,
which V1 deliberately does not do.

#### Session verification

`verifyTrackCheckoutSession` re-reads the Session from Stripe and requires: a
shape-valid ID, test mode, `mode=payment`, `purchaseKind=tracks`, an album
slug, a metadata track count matching the line items, at least one and at most
25 line items, `quantity: 1` on each, no recurring Price, no duplicate Price,
one currency, and Stripe's own subtotal/total accounting for the line items.
It returns a sanitized result — purchased track ID, title, number, amount, and
currency — and never a Stripe Price ID, an R2 key, a private filename, raw
metadata, the customer's email, or any part of the Session. It authorizes
nothing.

#### Historical Price policy for tracks

The full-album policy trusts a paid Session on its own authority for what it
charged. Tracks need one thing more: each line item must be **attributed** to
a track, and that runs through the Price ID.

The content model stores exactly one Price ID per track, with **no history
array**. So when a track's Price is replaced, the old Price ID stops matching
anything in current content. This is a real limitation, not a solved problem.
The bounded approach, in order:

1. **Current mapping** — the line item's Price matches a track's configured
   Price. The normal case.
2. **Positional fallback** — an unknown Price is recovered by aligning the
   line-item order with the Session's `trackIds` metadata. Both were written
   by this server at creation time, in album order, and Stripe preserves
   line-item order. Used only when the metadata is complete and its length
   matches the line-item count exactly. Such tracks are flagged
   `historicalPrice`.
3. **Refusal** — anything else returns `unknownPrice`. An old Price with no
   trustworthy path back to a track is never guessed at.

Consequence worth stating plainly: a Session whose metadata had to omit an
oversized ID list, or one created before this phase, cannot be itemized after
a Price change. It verifies as a legitimate payment but reports that it
cannot be broken down, rather than inventing a track name. Amounts shown are
always what Stripe actually charged, never the current price.

#### Webhook compatibility

`checkout.session.completed`, `.async_payment_succeeded`, and
`.async_payment_failed` are handled for both purchase kinds. The event's
metadata selects **which verifier runs and nothing more** — each verifier
independently re-reads the purchase kind from the Session it retrieves from
Stripe with our secret key, so a forged `purchaseKind` can only cause the
wrong verifier to be tried, which returns a safe permanent mismatch rather
than authorizing anything. Signature verification is unchanged. A failed
async payment is never verified for fulfillment. Duplicate deliveries remain
harmless: no presigning, no download, no local mutation, no database.

#### Manual Stripe test workflow

1. `pnpm dev`, and in another terminal
   `stripe listen --forward-to localhost:3000/api/stripe/webhook`.
2. Open the album, switch to **Select Individual Tracks**, pick a track.
3. Complete Checkout with test card `4242 4242 4242 4242`, any future expiry
   and CVC.
4. Confirm the success page lists the track and states that downloads are not
   connected.
5. Repeat with two tracks and confirm two line items and the combined total.
6. Cancel one attempt and confirm the track-specific notice.
7. Confirm the Stripe Dashboard shows the payments in **test mode** only.

### Phase 11C: per-track private fulfillment

Phase 11C. A paid track purchase now delivers the actual audio: one secure,
short-lived download per purchased track. Still Stripe **test mode**, still
no accounts and no order database.

#### Hybrid fulfillment, side by side

| | Full album | Individual track |
| --- | --- | --- |
| Route | `POST /api/download` | `POST /api/download/track` |
| Request | `{ sessionId }` | `{ sessionId, trackId }` |
| Object | one private **ZIP** | one private **audio file** |
| Delivered | one link | **one link per purchased track** |
| Contains | FLAC + MP3, artwork, liner notes, credits, extras | that track's audio, nothing else |

Intended production object layout:

```
albums/
└── <album-slug>/
    ├── <album-slug>-full-album.zip
    └── tracks/
        ├── 01-track-name.flac
        ├── 02-track-name.flac
        └── ...
```

**Artwork and extras belong only in the full-album ZIP.** No per-track ZIP is
ever created, and no archive is generated at runtime — a five-track purchase
produces five download buttons, not a bundle.

#### Entitlement

Unchanged from V1: **the paid Stripe Session is the entitlement.** No order
database, no customer account, no email recovery, no durable local record.

Every click re-authorizes from scratch. The authorizer answers two
deliberately separate questions:

1. **What was paid for?** Re-verified against Stripe via the Phase 11B
   `verifyTrackCheckoutSession`, from **finalized line items** — reused, not
   reimplemented, so there is exactly one interpretation of a track purchase
   in the codebase. The requested track must appear in that verified set;
   metadata alone never grants access.
2. **Can it be delivered right now?** Re-resolved fresh from published
   content plus an R2 HEAD. This can legitimately become "no".

#### Current-fulfillment policy

Does **not** block a past purchase:

- the display **Price changed** (entitlement came from finalized line items);
- the track was **retitled**, or the album **reordered** (identity is the
  stable ID);
- **individual sale was switched off** — that stops new checkouts; it would
  be wrong to retroactively confiscate something already bought. This is why
  fulfillment uses `getTrustedAlbumTrackCommerce` rather than
  `getTrustedTrackCommerce`, whose `testReady` bar includes `individualSaleEnabled`.

**Does** block, failing closed:

- **download disabled** — an explicit instruction to stop delivering;
- the **track ID changed or the track was removed** — nothing can be matched
  safely, and guessing risks delivering the wrong recording;
- **missing or invalid** private audio configuration;
- **commerce verification withdrawn** — that flag means a maintainer
  confirmed this Price maps to this file; once withdrawn the mapping is in
  doubt, and handing a paying customer the wrong recording is worse than a
  calm "temporarily unavailable";
- the **R2 object is missing** or fails its checks. A replaced object is
  allowed only when it still matches the current configuration.

When fulfillment is blocked, the success page still shows the purchased track
and **never suggests the payment did not happen** — it says the file is
temporarily unavailable and links to contact.

#### R2 verification before any link

A HEAD (never a body fetch) must show: the object exists, is non-zero, is
within the size ceiling, its content type matches the configured type, its
byte size matches when one is recorded, and the filename extension agrees
with the type. Two independent structural guarantees keep a track purchase
away from the album ZIP: the content type must be a **paid track audio type**
(FLAC or MP3, which a ZIP can never satisfy), and the key must sit under
`albums/<verified-slug>/tracks/` — derived from the verified album slug, never
hardcoded and never taken from the request. ETag is deliberately not treated
as a checksum; for multipart uploads it isn't one.

#### Temporary links

Reuses the existing presigner: GET-only, ~300 seconds, `Content-Disposition:
attachment` with the trusted filename. The browser chooses no expiration, no
object key, and no filename. Links are generated **only on click** — loading
the success page presigns nothing — and are never persisted, stored, or
logged. The same valid paid Session may request replacements indefinitely.

A presigned URL is a bearer credential until it expires: anyone holding it can
use it, and it is not a one-time download.

#### Rate limiting

A separate `download:track` scope, **30 requests per 10 minutes** per
privacy-conscious client identifier — higher than the album's 20 because one
purchase legitimately produces several clicks plus re-requests after
expiry. `429` with `Retry-After`. As with every limiter here, it is
**in-memory and per-instance**: it does not survive a restart and is not
shared across serverless instances.

#### Per-track download UI

One row per purchased track: number, title, amount paid, and a Download
button whose accessible name includes the track title. State is keyed by
track ID, so one track's pending or failed state never disables another, a
duplicate click on the same track is ignored while pending, and a failure
stays recoverable. There is no "Download all" and no automatic multi-download
— clicking one track downloads exactly that track.

#### Webhook

Unchanged by this phase, and deliberately so: it verifies track Sessions but
**generates no download URL and touches no R2 object**. Delivery happens only
in response to a customer clicking.

#### Accepted V1 limitations

- **The Session is the entitlement.** Lose the success URL and there is no
  account or email to recover it from. Anyone with the Session ID can request
  links for the tracks that Session bought.
- No purchase history, no re-download portal, no receipt email.
- Rate limits are per-instance and reset on restart.
- No durable webhook event deduplication.

#### Manual test workflow

1. `pnpm dev`, plus `stripe listen --forward-to
   localhost:3000/api/stripe/webhook`.
2. Buy one track with test card `4242 4242 4242 4242`.
3. Confirm one download row, download it, confirm the file and filename.
4. Buy two tracks; confirm two rows and that each downloads independently.
5. Disable **Download enabled** for one purchased track in Sanity, publish,
   and confirm that row reports unavailable while the other still works.

#### Production migration

Before real money: replace every test object with the real master, record
each byte size, move to live-mode Stripe Products/Prices (a deliberate
separate activation), confirm every track ID is final, set each track's
**Commerce verification status** to *Verified*, and confirm no key or
filename still reads as test/dummy. `pnpm commerce:diagnose-tracks -- connect`
and `pnpm content:preflight -- production` must both come back clean.

### Phase 11B boundaries

Built: request contract, route, trusted selection, per-Price verification,
multi-line Sessions, idempotency, activated selection UI, cancel flow, the
track Session verifier, success-page itemization, webhook compatibility,
diagnostics, and tests.

Not built, on purpose — all of it is Phase 11C:

- Per-track download buttons and presigned R2 URLs
- A track fulfillment authorization endpoint
- Webhook-driven file delivery

And still deliberately absent: live payments, customer accounts, a persistent
or cross-album cart, an order database, email recovery, bundle discounts, and
automatic substitution of the album Price.

### Phase 11A boundaries

Built: content model, stable identity, public/private contracts, readiness
resolver, trusted single-track lookup, trusted multi-track selection
resolver, purchase-mode and selection UI, price presentation, the track
diagnostic, preflight integration, tests, and this documentation.

Not built, on purpose:

- **Phase 11B — multi-line Checkout.** A `POST` endpoint accepting
  `{ albumSlug, selectedTrackIds }`, calling `resolveTrustedTrackSelection`,
  and creating one Stripe test Checkout Session with one line item per track.
- **Phase 11C — per-track fulfillment.** Verifying the paid Session,
  resolving each purchased track's private object, and issuing one
  short-lived presigned URL per track (one Download button each).

No track Checkout Session is created, no track download is delivered, no
presigned URL is generated, and no live payment is enabled anywhere in this
phase.

### Real-content migration checklist

Before individual-track sales can be real:

1. Replace every test object with the real full-quality master for that track.
2. Re-record each object's content type and byte size.
3. Replace test Stripe Products and Prices with live-mode ones (which also
   requires the live Stripe activation this project has deliberately not done).
4. Confirm each track's ID is final — changing one after a sale breaks the
   mapping to what was bought.
5. Set every track's **Commerce verification status** to *Verified*.
6. Confirm no object key or filename still reads as test/dummy/sample.
7. Run `pnpm commerce:diagnose-tracks` and `pnpm content:preflight --
   production`, and clear every blocker.

## Public audio previews

Phase 8. Short promotional clips that anyone can play from the home page and
the album page. Managed entirely through Sanity.

### Public previews vs. paid downloads

These are two separate systems and must never be crossed.

|                | Public preview clip | Paid full album |
| -------------- | ------------------- | --------------- |
| Stored in      | Sanity assets (`cdn.sanity.io`) | Private Cloudflare R2 bucket |
| Reachable by   | Anyone, directly from the CDN | Only a verified paid Stripe Session, via a short-lived presigned URL |
| Format         | MP3 excerpt, 30–90 s | Full-album ZIP |
| Authorization  | None — it is marketing | `src/commerce/download-authorization.ts` |
| Set in Studio  | Track → *Preview clip* tab | Album format → commerce fields |

The preview system reads `previewFile` / `previewExternalUrl` and nothing
else. It has no access to `r2ObjectKey`, `downloadFilename`, or any Stripe
identifier: those are not projected into the preview query at all, and the
R2 bucket remains private. Never upload a full song, a master, or an album
package to a preview field, and never paste a presigned download URL into
the external-URL field.

### Content model

On each **track** (`src/sanity/schemaTypes/objects/track.ts`):

- **Preview enabled** — editorial intent. On its own it does **not** make a
  track playable.
- **Preview audio file** — the preferred source; an uploaded Sanity file asset.
- **Preview external URL** — an alternative public `https` URL. Use one
  source or the other; if both are set the uploaded file wins and Studio
  warns.
- **Preview label** — optional note shown to listeners, e.g. "Opening verse".
- **Approximate preview length (seconds)** — an editorial estimate only.
  Studio cannot read real audio duration from an upload, so this is never
  auto-verified and is never used for seeking.
- **Verification** — whether the artists have confirmed the excerpt is
  approved and cleared.

On each **album**: **Featured preview track ID** selects which track the
home-page player opens on.

A track is playable only when `previewEnabled` is true **and** a source
resolves to a safe URL. Everything else — no preview planned, preview
planned but no clip yet, an unusable URL — is an *unavailable* state, not an
error: the row says "Preview unavailable", renders no play control, and the
page builds and publishes normally. Previews are never required.

### Recommended clip specification

- 30–90 seconds
- MP3 (M4A/AAC is tolerated; the schema warns)
- 192–256 kbps
- Normalized loudness, no long silence at either end
- An approved excerpt only — never the full song

WAV and FLAC are rejected as public preview formats: they are many times
larger for no audible benefit on a preview, and a lossless master does not
belong on a public CDN. Lossless files belong in the private paid package.

### Studio upload steps

1. Open `/studio` → **Album** → the album → **Tracks** → the track.
2. Open the **Preview clip** tab.
3. Turn on **Preview enabled**.
4. Upload the MP3 into **Preview audio file** (or set **Preview external
   URL** instead — not both).
5. Optionally set **Preview label** and **Approximate preview length**.
6. Set **Verification** to *Verified* once the artists have approved the
   excerpt. An unverified clip still plays, so the diagnostic calls this out.
7. Optionally set **Featured preview track ID** on the album to this track's
   ID.
8. **Publish** the album. Only published documents are ever queried.

### Delivery and caching

Preview audio is served **directly from the Sanity asset CDN** to the
browser's audio element. Next.js never proxies, downloads, or optimizes it:
there is no image-pipeline involvement (`next.config.ts` allow-lists
`cdn.sanity.io/images/**` for `next/image` only), no server-side fetch of
audio bytes, and no route that streams audio. Assets are immutable and
content-addressed, so normal browser caching applies.

Album-page HTML follows the same revalidation policy as the rest of the site
(`src/content/fetch.ts`): 10 minutes in production, and `0` in development,
so a newly published preview appears on the next reload while you are
working.

### Diagnostic

```bash
pnpm audio:diagnose                        # every album, content only, no network
pnpm audio:diagnose -- the-long-room       # one album
pnpm audio:diagnose -- the-long-room check # additionally HEAD each preview URL
```

Reports per track: preview enabled, source configured, source type, whether
the URL is usable, verification state, public readiness, and a plain-language
reason for any failure. It is read-only, prints only a URL's host and
extension (never the full URL), makes no Stripe or R2 call, and performs no
network request at all unless `check` is passed — in which case it issues
bounded `HEAD` requests only (5 s timeout, 40 requests per run maximum) and
never downloads a body.

> Arguments are bare words, not flags. The installed Sanity CLI rejects
> unknown `--flags` before an exec'd script starts but forwards plain
> arguments. `pnpm commerce:preflight -- test` works for the same reason.

### Test-audio workflow

No audio — real or generated — is committed to this repository.

```bash
pnpm audio:test-clip
```

writes a synthesized chime to `test-audio/` (git-ignored): a few sine tones
with a soft envelope, ~20 seconds, containing no music and nothing
copyrighted. If `ffmpeg` is on `PATH` an MP3 is produced too; otherwise the
WAV alone is fine for local playback testing and the script prints the
conversion command.

Then: upload it to one track via the Studio steps above, publish, run
`pnpm audio:diagnose` to confirm `publicReady=true`, and test in the browser
(see the manual procedure below).

**Before launch:** clear the test clip from every track (delete the asset in
the Preview audio file field), re-run `pnpm audio:diagnose` and confirm no
track reports a test clip, then upload the artists' approved excerpts.

### Playback behavior

`src/components/media/audio-engine.ts` owns **one** `HTMLAudioElement` for
the entire site, created lazily on first use. Player components bind to it
through `useAudioPreview`, so:

- Only one preview can ever play — starting a second stops the first, and
  the first player's UI updates to match rather than showing a stale
  "playing" control.
- Nothing plays without a user gesture. There is no autoplay path in the
  codebase.
- Switching track resets progress and duration.
- Unmounting (including navigating away) releases the element and stops
  playback.
- A failed clip sets a recoverable error state; pressing play again
  re-attaches the source and retries. One failed track never affects
  another.
- A missing source is an *unavailable* state, never an error.

### Accessibility

- Every play control is a native `<button>` whose accessible name contains
  the track title ("Play preview of Salt Air" / "Pause preview of Salt Air").
- Tracks without a usable source expose no play control on the album page
  and a disabled one in the home-page card — never an inert button that
  looks live.
- The seek control is a real ARIA slider: focusable, with
  `aria-valuemin/max/now` and a spoken `aria-valuetext` ("0:30 of 1:30").
  Arrows seek 5 s, PageUp/PageDown 10 s, Home/End jump to the ends. Pointer
  events cover mouse, pen and touch, with `touch-action: pan-y` so vertical
  page scrolling still works from the bar.
- Loading, ended, error, and unavailable states are announced through a
  single `role="status"` live region. Elapsed time is deliberately **not**
  announced — a per-second live region would make the page unusable with a
  screen reader.
- Error copy is generic by design: it never contains a URL, a media error
  code, or a browser message.
- Focus styling comes from the global `:focus-visible` rule in
  `src/app/globals.css`. The player never steals focus.
- The seek control keeps its place in the focus order while a clip loads,
  rather than appearing and disappearing.

### Known browser limitations

- Duration is unknown until the browser reports metadata, so the seek bar is
  inert and times show `--:--` for a moment after pressing play. Seeking is
  refused rather than guessed during that window.
- iOS Safari will not load audio metadata until a user gesture, so a clip's
  duration may only appear after the first play rather than on page load.
- Mobile browsers route preview audio through the ringer/media volume; there
  is no in-page volume control, because the design has none and the OS
  control is the one users expect.
- Autoplay is blocked by every modern browser. This is not worked around —
  playback always starts from a tap or click.

### Manual browser-test procedure

Automated tests cover the engine, the resolver, the seek maths, and the
accessible copy, but not a real browser. Run this once a clip is uploaded:

1. `pnpm audio:test-clip` and upload the MP3 (or WAV) to **one** track via
   the Studio steps above. Publish the album.
2. `pnpm audio:diagnose` — confirm that track reports `publicReady=true`.
3. `pnpm dev`, then open the album page (`/albums/the-long-room`).
4. Press that track's play control. Audio starts; the label becomes
   "Pause preview of …"; time and the progress bar advance.
5. Press it again. Playback pauses; pressing play resumes from the same
   position, not from zero.
6. Drag the seek bar forward and back. Position follows the pointer and
   clamps at both ends.
7. Attach the clip to a second track, publish, reload, and start it while
   the first is playing. The first must stop, and its control must return to
   "Play preview of …".
8. Keyboard only: Tab to a play control, activate with Enter and Space; Tab
   to the seek bar and use ArrowLeft/Right (5 s), PageUp/PageDown (10 s),
   Home and End.
9. Narrow the viewport to 320px. Controls stay reachable, long titles wrap
   onto their own line, and nothing overlaps the transport.
10. Open the home page and check the album player there behaves the same,
    and that navigating away stops playback.
11. Clear the clip from a track and republish — the row must read "Preview
    unavailable" with no play control, and no error.
12. Set that track's **Preview external URL** to a valid-looking but
    non-existent `https` URL and republish — pressing play must show
    "This preview could not be loaded. Select play to try again.", pressing
    play again must retry, and the other track must still play normally.
13. Confirm commerce is unaffected: complete a test Checkout and download
    the album ZIP (see [Manual webhook and download test
    procedure](#manual-webhook-and-download-test-procedure)).

### Real audio still required

Every preview field is empty. The site currently reports "preview
unavailable" for every track, which is the correct and honest state. Before
launch the artists must supply approved MP3 excerpts, and each clip's
**Verification** must be set to *Verified*.

## Contact form architecture

The contact form on `/contact` delivers messages by email to a fixed,
server-configured recipient. Nothing is stored anywhere: there is **no
contact-message database, no admin inbox, no Sanity document, no
`localStorage`, no repository file, no CRM, no newsletter signup, no file
attachments, and no automated or AI-generated reply.** An email arrives in
Andre and Renee's inbox, or the visitor is told plainly that it did not.

### Flow

1. The visitor completes the form (`src/components/contact/ContactForm.tsx`,
   a Client Component).
2. The browser validates locally as a courtesy — same length bounds and
   email check the server uses, shared via `src/contact/form-state.ts` — and
   `POST`s a small JSON body to `/api/contact`.
3. The Route Handler (`src/app/api/contact/route.ts`, Node runtime) applies,
   in order: body-size limit → content type → same-origin → rate limit →
   JSON parse → strict schema → honeypot → timing check.
4. `src/contact/email-template.ts` composes a plain-text and an
   HTML-escaped body; the subject is built server-side from the
   application's own inquiry-type label.
5. `src/contact/send.ts` (a `server-only` wrapper around
   `src/contact/resend-client.ts`) sends it through Resend.
6. The route returns a coarse status code; the form renders the matching
   honest outcome.

### What the browser controls, and what it does not

The request body is validated by `.strict()` Zod schema
(`src/contact/contact-request.ts`), so an unknown property is a **rejection**,
not a silently-ignored field. The visitor may supply only:

| Field | Rules |
| --- | --- |
| `name` | 2–100 characters after whitespace normalization |
| `email` | Valid single address, ≤254 characters, no header-unsafe characters |
| `inquiryType` | One of the six ids in `src/contact/inquiry-types.ts` |
| `message` | 10–5000 characters after newline normalization |
| `consent` | Must be exactly `true` |
| `companyWebsite` | Honeypot — must be empty |
| `formStartedAt` | Optional epoch-ms timestamp; advisory only |

The **server** controls the destination address, the sender address, the
subject, the Reply-To construction, the rate limits, and the credentials.
There is no request field through which a caller could redirect a message:
`to`, `from`, `replyTo`, `subject`, `html`, `attachments`, and
`redirectUrl` all fail validation. This is covered by tests.

### Fixed recipient and Reply-To

`CONTACT_TO_EMAIL` is the only destination, read from server environment on
every send. `CONTACT_FROM_EMAIL` (optionally displayed as
`CONTACT_FROM_NAME`) is the sender, and must be an address on a domain
verified with the provider. The visitor's own address is used **only** as
`Reply-To`, after validation — so replying in the mail client answers the
visitor directly, while the message itself is sent from the site's verified
domain (sending *as* the visitor would fail SPF/DKIM and land in spam).

Every value that reaches an email header is checked for CR/LF and control
characters (`isHeaderSafe` in `src/contact/validation.ts`) before it gets
there, so a header-injection attempt — `alice@example.com\nBcc: …` — is
rejected at the schema, and again at the send boundary.

### Spam protections

Deliberately lightweight for V1. **No CAPTCHA and no Turnstile** — neither is
justified without a measured abuse problem, and both cost real users
(especially keyboard and screen-reader users) something.

- **Honeypot** (`companyWebsite`): a real input that is
  `aria-hidden`, `tabIndex={-1}`, positioned off-screen, and
  `autoComplete="off"` — so it is absent from the focus order and the
  accessibility tree, never announced, but still submitted for the server to
  check.
- **Minimum completion time**: a submission arriving less than 3 s after the
  form mounted is discarded. A missing, future, or implausible timestamp is
  ignored rather than treated as spam.
- **Rate limiting, strict body limits, strict field validation, and
  same-origin validation** (below).

A triggered honeypot or timing check answers **`200 {ok: true}` and sends
nothing** — identical to a real success from the caller's point of view.
Telling a bot which control caught it is free tuning information. The
sanitized server log records what actually happened
(`outcome=spamHoneypot` / `outcome=spamTooFast`).

### Rate limiting

**5 submissions per hour** per privacy-conscious client identifier (a
truncated SHA-256 of the best-available client IP header — never the raw
address, never logged). Contact uses its own `contact` scope, so it never
consumes the Checkout or download budget, and vice versa.

The limiter runs **before** validation, so malformed and junk requests
consume budget too. It is the same shared in-process limiter used by
commerce (`src/server/rate-limit.ts`), and carries the same limitation:
**it is not globally consistent across serverless instances.** Each instance
keeps its own counters, so a client whose requests are load-balanced across
instances can exceed 5/hour by roughly the instance count, and counters
reset when an instance restarts. That is an accepted V1 tradeoff for a small
artist site — it stops a single-instance submission loop and costs nothing
to run, but it is not a substitute for a shared store (Redis/Upstash).

### Response codes

| Status | Body | Meaning |
| --- | --- | --- |
| 200 | `{ok: true}` | Accepted and sent (or silently discarded as spam) |
| 400 | `{error: "invalidJson"}` | Body was not JSON |
| 400 | `{error: "invalidContentType"}` | Not `application/json` |
| 400 | `{error: "invalidRequest", fields}` | Failed validation — field **names** only |
| 403 | `{error: "invalidOrigin"}` | Missing or foreign `Origin` |
| 413 | `{error: "bodyTooLarge"}` | Over 16 KB |
| 429 | `{error: "rateLimited"}` | Rate limited; `Retry-After` set |
| 502 | `{error: "deliveryFailed"}` | Provider reached but the message was not delivered |
| 503 | `{error: "deliveryUnavailable"}` | Email is not configured; nothing was attempted |

Every response carries `Cache-Control: no-store`. No response ever contains
a provider name, a provider error, a configured address, or any part of a
key — asserted by tests.

### Email delivery is optional at build time

Every reader in `src/contact/env.ts` is non-throwing and does no I/O, and
the provider client is lazy — importing it makes no network call and
requires no configuration. **Public pages build and render normally with
contact email entirely unconfigured**; a submission then honestly returns
503. This is verified by building both with and without the variables set.

`src/contact/send.ts` carries the `server-only` guard, so a Client Component
importing it fails the build — that is what keeps `RESEND_API_KEY`,
`CONTACT_TO_EMAIL`, and `CONTACT_FROM_EMAIL` out of the browser bundle. The
Client Component receives only public copy, the public inquiry-type list,
the form values, and the submission state.

### Logging and privacy

`src/contact/log.ts` emits one sanitized line per request. It has **no
field** for the visitor's name, the message, the request body, the API key,
the configured recipient, or a provider response — they cannot be logged
because there is nowhere to put them. The one identifying field, the
visitor's email, is masked to `a…e@example.com` before printing. Example:

```
[contact] op=contact.submit outcome=sent reqId=… status=200 inquiry=press email=a…e@example.com durationMs=412
```

The email itself contains the visitor's name, address, inquiry type,
message, submission time, and the request's correlation id — and
deliberately **not** their IP address, user agent, cookies, or any Stripe/R2
detail.

The on-page privacy note states only what is true: the details are sent to
Andre and Renee so they can reply, and are not added to a mailing list. It
makes **no retention-period claim** (none has been defined) and **no
response-time promise** (none has been agreed) — a test asserts the copy
contains neither.

### Environment variables

All server-only; none carries a `NEXT_PUBLIC_` prefix. See `.env.example`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `RESEND_API_KEY` | Yes | Provider credential (`re_…`) |
| `CONTACT_TO_EMAIL` | Yes | Fixed destination — Andre and Renee's inbox |
| `CONTACT_FROM_EMAIL` | Yes | Verified sending address |
| `CONTACT_FROM_NAME` | No | Display name on the From header |
| `NEXT_PUBLIC_SITE_URL` | Production | Canonical origin for same-origin validation |

A restart (`pnpm dev`, or a redeploy) is required for any change to take
effect.

### `pnpm contact:diagnose`

A read-only report of whether delivery could work right now. It makes **no
network call and sends no email** by default, and prints booleans only —
never a key, never a fragment of one, and addresses only masked.

```bash
pnpm contact:diagnose                  # configuration only, no network
pnpm contact:diagnose -- --send-test   # sends ONE real test email
```

`--send-test` sends a single, clearly-labelled test message to the
**already-configured** recipient. There is no destination argument — it
cannot be aimed anywhere else — it refuses to run while any blocking reason
remains, and it never runs as part of `pnpm test` or `pnpm build`.

### Local testing

The fastest path needs no domain verification: create a Resend account, use
the shared sandbox sender `onboarding@resend.dev` as `CONTACT_FROM_EMAIL`,
and set `CONTACT_TO_EMAIL` to the address that owns the Resend account —
the sandbox sender can only deliver there.

```bash
# .env.local
RESEND_API_KEY=re_…
CONTACT_TO_EMAIL=your-own@example.com
CONTACT_FROM_EMAIL=onboarding@resend.dev
CONTACT_FROM_NAME=Beeka website
```

Then `pnpm contact:diagnose` to confirm, restart `pnpm dev`, and use the
[manual contact test procedure](#manual-contact-test-procedure).

### Production domain verification

The sandbox sender is not usable in production. Before launch, a domain must
be added in Resend and its DNS records (SPF/DKIM, and DMARC if the domain
has a policy) published — see the
[Phase 9 contact launch checklist](#phase-9-contact-launch-checklist).
Until the domain is verified, the provider **rejects** sends from that
address and the form correctly reports a delivery failure rather than a
success.

### Testing

`src/contact/__tests__/` and `src/app/api/contact/__tests__/` cover the
schema, normalization, header-injection attempts, honeypot and timing
checks, origin and size rejection, rate limiting and reset, the unconfigured
/rejected/unreachable/timed-out provider paths, fixed recipient and
Reply-To, HTML escaping and plain-text preservation, log and response
hygiene, `Cache-Control`, and the client-side state mapping.

The provider is mocked **only at its network boundary** (the `resend`
package). Everything else runs as the real implementation, and **no
automated test sends a real email.**

## Search, sharing, and indexing (Phase 10)

Everything in this section lives under `src/seo/`. The guiding rule is that
**an absent value is published as nothing, never as a guess.** No fabricated
domain, no `localhost` canonical, no placeholder social image, no schema.org
claim the content cannot support.

### Metadata architecture

One builder, used by every route:

| Module | Responsibility |
| --- | --- |
| `src/seo/site-url.ts` | Validates `NEXT_PUBLIC_SITE_URL`; path normalization; absolute-URL joining |
| `src/seo/routes.ts` | The single registry of public routes and non-public prefixes |
| `src/seo/metadata.ts` | Pure `Metadata` builder — titles, canonical, Open Graph, Twitter, robots |
| `src/seo/route-metadata.ts` | The content-aware wrapper pages call from `generateMetadata` |
| `src/seo/indexing.ts` | Whether this deployment should be indexed at all |
| `src/seo/robots-policy.ts` | The two `robots.txt` behaviours |
| `src/seo/sitemap-entries.ts` | Sitemap composition rules |
| `src/seo/jsonld.ts` | `</script>`-safe JSON-LD serialization |
| `src/seo/structured-data.ts` | schema.org node builders, each gated on verified content |
| `src/seo/JsonLdScript.tsx` | Renders a node, or nothing |

`metadata.ts` is deliberately **pure** — it reads no environment and fetches
nothing — so every rule in it is unit-tested without a Sanity project. The
content-fetching half is `route-metadata.ts`; splitting them is why
`src/seo/__tests__/metadata.test.ts` can exist at all.

A typical page is now one line:

```ts
export async function generateMetadata(): Promise<Metadata> {
  return routeMetadata({ description: galleryMeta.description, path: "/gallery" });
}
```

**Titles.** The root layout registers `default: "{name} — {tagline}"` and
`template: "%s — {name}"`. Route titles are therefore plain (`"Gallery"`),
never `"Gallery | Andre & Renee Beeka"` — the previous code hardcoded the
site name into five pages and had to use `title.absolute` to stop it being
appended twice. Fixed-route titles come from `PUBLIC_ROUTES`, so the sitemap,
the breadcrumbs, and `<title>` cannot disagree. The home page is the one
route marked `usesSiteDefaultTitle`.

Open Graph titles are composed explicitly (`resolveSocialTitle`), because
Next.js does not run `title.template` over `openGraph.title`.

### Canonical URLs

`src/seo/site-url.ts` is a **separate module** from `src/server/origin.ts` on
purpose. That one answers "may this browser-submitted request proceed?" and
fails closed with a 503; restructuring it would weaken the commerce and
contact origin checks. This one answers "what absolute URL may we publish?"
and fails *silent*.

| Configuration | Development | Production |
| --- | --- | --- |
| Unset | `http://localhost:3000` | `null` — no canonical emitted |
| `https://example.com/` | accepted, normalized to origin | accepted |
| `http://example.com` | accepted | `null` (`insecureScheme`) |
| `https://localhost:3000` | accepted | `null` (`localhostInProduction`) |
| `not a url`, `ftp://…` | `null` (`malformed`) | `null` (`malformed`) |

When the origin is `null`, `alternates.canonical`, `og:url`,
`metadataBase`, every sitemap entry, and the `Sitemap:` line in `robots.txt`
are all **omitted**. The build still succeeds; `pnpm launch:preflight --
production` is where that gets reported as blocking.

### Route metadata

| Route | Title | Canonical | Social image | Robots |
| --- | --- | --- | --- | --- |
| `/` | site default | yes | none | default |
| `/albums` | Music | yes | none | default |
| `/albums/[slug]` | album title | yes | cover, when real | default |
| `/about` | Our Story | yes | none | default |
| `/across-the-years` | Across the Years | yes | none | default |
| `/gallery` | Gallery | yes | none | default |
| `/press` | Press & Stories | yes | none | default |
| `/contact` | Contact | yes | none | default |
| `/purchase/success` | Checkout | **no** | **no** | `noindex, nofollow, nocache` |
| `/design-system` | Design system | no | no | `noindex, nofollow` |
| `/studio` | from `next-sanity` | no | no | disallowed in robots.txt |
| 404 | Page not found | no | no | `noindex, follow` |

Album metadata uses the title, the album's own description, and its cover
artwork. It never uses pricing or format configuration, Stripe Price/Product
IDs, R2 object keys, the donation organization (unconfirmed), credits
(unconfirmed), or any collaborator relationship.

`/purchase/success` gets **no** canonical, **no** Open Graph block, and
**no** Twitter card — every one of those fields would make a page that exists
for exactly one customer and one Session look shareable. The Session ID never
appears in any metadata field.

### Sitemap

`/sitemap.xml` lists the seven fixed public routes plus every published album
with a usable slug. `isIndexablePath` is applied to every candidate, including
registry entries, so a non-public route added to `PUBLIC_ROUTES` by mistake
still cannot reach the sitemap.

Defined fallback behaviour:

- **No publishable site URL** → empty sitemap. A sitemap of `localhost` URLs
  is worse than none, and throwing would fail the production build.
- **Sanity unconfigured/unreachable/empty** → `getAlbumSlugs` falls back to
  the placeholder slugs, so the fixed routes and the placeholder catalogue are
  listed. Those are the pages the site actually serves in that state.
- **Missing or malformed album slug** → dropped. Duplicates (which occur when
  Sanity and the placeholder data supply the same slug) are removed.

**No `lastModified` is emitted anywhere.** The content layer normalizes Sanity
documents into UI shapes and does not carry `_updatedAt` to the page level,
and the fixed routes have no meaningful modification date — a build timestamp
would be a fabricated change signal on every deploy.

### robots.txt

Indexing is **opt-in**. `resolveIndexingPolicy` allows it only for a
production build, on a non-preview deployment, with a valid https origin.

```
# production
User-Agent: *
Allow: /
Disallow: /studio
Disallow: /design-system
Disallow: /purchase
Disallow: /api

Sitemap: https://<production-origin>/sitemap.xml
```

```
# development, preview deployments, or production with an unusable site URL
User-Agent: *
Disallow: /
```

Preview deployments are detected via `VERCEL_ENV`; on a host that does not set
it, `NODE_ENV` and the site URL decide alone. Disallowing previews matters
because they are real public URLs serving near-duplicate content the
production site would then compete with.

`robots.txt` governs *crawling*, not indexing — a disallowed URL can still
appear in results if linked from elsewhere. That is why `/purchase/success`
and `/design-system` also carry a page-level `noindex`, asserted by tests. The
two mechanisms are complementary; neither substitutes for the other.

### Social-sharing images

- **Album pages** use the cover artwork, but only when it is a real image
  asset. A placeholder frame yields no `og:image` at all.
- **Every other page** has **no social image**. The project has no approved
  site-level artwork, and Phase 10 does not create branded assets. A missing
  image is better than a broken or invented one.
- `twitter:card` is `summary`, not `summary_large_image`: album artwork is
  4:5 portrait by design and would crop badly, and pages with no image would
  render as a bare summary anyway.

Image URLs are absolute Sanity CDN URLs. **No private R2 content is ever
referenced.**

### Structured data

Emitted today:

| Type | Where | Why it is safe |
| --- | --- | --- |
| `WebSite` | every page | The site's own name and URL |
| `MusicGroup` | every page | Name and URL only |
| `BreadcrumbList` | album detail | Navigation structure; asserts no facts |
| `MusicAlbum` | album detail | **Only when `verification === "verified"`** |

Deliberately **not** emitted, and why:

- **`Offer` / any price.** Commerce is Stripe test mode. Publishing an offer
  would tell search engines a purchasable price exists where no real charge
  can be made.
- **`sameAs`.** Every social link in the current content is `href: null`.
- **`foundingDate`, `recordLabel`, `member`, `genre`, `award`.** No verified
  source exists for any of them.
- **`AggregateRating` / `Review`.** No reviews exist.
- **Donation organizations and collaborator relationships.** Unconfirmed by
  the artists.
- **Track durations and preview audio URLs** inside `MusicAlbum`. The stored
  durations are display strings, not the ISO 8601 durations schema.org
  expects, and a preview is an excerpt, not the work. Track *names* only.

`@id` for the artist is `{origin}#artist` — a site-local identifier, because
the project has no MusicBrainz or Wikidata ID to cite.

**JSON-LD safety.** `serializeJsonLd` escapes `<`, `>`, `&`, U+2028, and
U+2029 as `\uXXXX` sequences. `JSON.stringify` escapes none of these, so an
album title containing `</script>` — typed in Studio by an editor or an
attacker — would otherwise close the script element and let everything after
it be parsed as markup. Covered by `src/seo/__tests__/jsonld.test.ts`,
including nested values and object keys.

### Security headers

Set in `next.config.ts`. Verified against a real production server, not just
reasoned about.

Site-wide, including `/studio`:

| Header | Value |
| --- | --- |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `X-Frame-Options` | `DENY` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` — **production only** |

`/purchase/success` additionally overrides `Referrer-Policy` to `same-origin`
and sets `Cache-Control: private, no-store`.

HSTS deliberately omits `preload`: submission is effectively irreversible for
a domain, and this project does not yet own a permanent production domain.
That decision belongs in the launch checklist, not a config default.

`payment=()` is safe specifically because Checkout is Stripe-hosted on
Stripe's own origin — this site never invokes the Payment Request API itself.

#### Content-Security-Policy — scope and honest limits

The CSP is applied to **every path except `/studio`** (matcher:
`/:path((?!studio).*)`). Next.js merges header rules by appending, and two
`Content-Security-Policy` headers are *intersected* by the browser rather than
one overriding the other — so the exclusion has to happen in the matcher, not
by declaring a looser second policy.

Excluding Studio is deliberate. It is a large third-party application that
builds its own DOM, injects styles at runtime through styled-components, and
evaluates code dynamically. Pinning an unexercised policy to it risks breaking
the authoring environment the owners depend on, for no security benefit that
matters: `/studio` is behind Sanity authentication, serves no public content,
is disallowed in `robots.txt`, and is excluded from the sitemap.

**This is not a strict CSP and must not be described as one.**

- `script-src` includes `'unsafe-inline'`. The Next.js App Router streams
  server-rendered payloads through inline `<script>` tags. Removing it
  requires per-request nonces → middleware → every page rendering dynamically,
  losing static generation on eight routes. That is a real trade-off, not a
  shortcut.
- `style-src` includes `'unsafe-inline'` for the same structural reason.
- `'unsafe-eval'` is present **in development only**, for the Next.js error
  overlay. Production omits it (verified in the emitted header).

What the policy does buy, at no compatibility cost:

```
default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none';
form-action 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
img-src 'self' data: https://cdn.sanity.io; media-src 'self' https://cdn.sanity.io;
font-src 'self'; connect-src 'self' https://cdn.sanity.io; manifest-src 'self';
upgrade-insecure-requests
```

- `frame-ancestors 'none'` — the site cannot be framed, so a purchase or
  contact submission cannot be clickjacked. This is compatible today because
  the Presentation tool / Visual Editing is **not** enabled; if it is ever
  added, that iframes the public site inside Studio and this directive will
  need a Sanity origin.
- `base-uri 'self'` — an injected `<base>` cannot re-point every relative URL.
- `form-action 'self'` — a form cannot be made to POST off-origin. Checkout
  and downloads are *navigations* (`window.location.assign`), not form
  submissions, so redirecting to `checkout.stripe.com` and to R2 presigned
  URLs is unaffected — no CSP directive governs top-level navigation.
- Host allow-lists on `img-src` / `media-src` / `connect-src` — an injected
  `<img>` or `fetch` cannot exfiltrate to an arbitrary origin.

Stripe and Resend need no allowances: Stripe is a full-page redirect, and
Resend is only ever called server-side.

### Error, loading, and unavailable states

| File | Purpose |
| --- | --- |
| `src/app/error.tsx` | Route error boundary — renders **nothing** from the error object |
| `src/app/not-found.tsx` | Global 404, now `noindex` |
| `src/app/albums/[slug]/not-found.tsx` | Unknown album slug (pre-existing) |
| `src/app/albums/[slug]/loading.tsx` | Album detail renders on demand |
| `src/app/purchase/success/loading.tsx` | Live Stripe Session verification takes seconds |

The error boundary shows no message and no digest. On a production build
`error.message` is React's redacted placeholder, but in development it is
whatever threw — for this application that means Sanity connection details, a
provider error string, or a configuration value. None of it belongs in front
of a visitor; the server log already has it.

The specific, honest failure states are handled where they happen and are
**not** routed to the boundary: Sanity unavailable falls back to placeholder
content, an unknown slug calls `notFound()`, a failed Checkout or download
reports its own sanitized message, an unloadable audio preview disables its
control, and an undeliverable contact form says so. The boundary exists for
the genuinely unexpected case only.

Loading states are static text with `role="status"` — no skeleton blocks and
no shimmer. The approved design has neither, and static text is also the
correct behaviour under `prefers-reduced-motion`. The `/purchase/success`
wording is careful not to imply an outcome, because verification may well
report that the payment did not complete.

### Building with nothing configured

The public site now builds with Sanity, Stripe, R2, and Resend **all absent**.
This required a fix: `src/sanity/lib/image.ts` previously imported
`src/sanity/env.ts`, which throws at import time on missing variables. Because
`src/content/normalize/shared.ts` imports it and every page imports
`@/content`, an unconfigured build failed while collecting page data instead
of falling back to placeholder media. The builder is now constructed lazily
and returns `undefined` when no project is configured; `src/sanity/env.ts`
still throws, which is correct for the Studio. Covered by
`src/sanity/lib/__tests__/image.test.ts`.

## Analytics (Phase 13)

Four analytics capabilities, from three providers, each with one job and each
independently switchable. **Everything is off by default.** With nothing
configured the site makes no analytics request, sets no cookie, writes no
storage, and shows no consent banner — it is byte-for-byte the site that
shipped before this phase, including its Content-Security-Policy.

> **This is technical privacy support, not legal advice.** Nothing here
> establishes compliance with GDPR, ePrivacy, UK PECR, CCPA, or any other
> regime. It gives visitors a real, working choice and makes GA4 respect it.
> Whether that choice is sufficient — and whether consent must also be
> obtained before Cloudflare's or Vercel's cookieless measurement runs — is a
> question for the site's owners and their counsel, not for this codebase.

### Why four capabilities and not one

| Capability | Answers | Cost |
| --- | --- | --- |
| Cloudflare Web Analytics | How much traffic, which pages, where from, which devices/browsers/countries, real-user performance | Free |
| Vercel Web Analytics | The same questions again, but per deployment, with route-level detail and bounded custom events | **Plan-gated — see the warning below** |
| Vercel Speed Insights | Core Web Vitals from real visitors — is the motion system costing anyone anything? | **Plan-gated — see the warning below** |
| Google Analytics 4 (Standard) | Visitor journeys, acquisition, funnels, paths, and the custom behavioural events | Free |

Cloudflare is the baseline and the one that should always be on: it is free,
cookieless, needs no consent prompt to be useful, and answers most of the
questions above on its own. GA4 exists for the questions Cloudflare
deliberately cannot answer — how a visitor moved through the site before they
started a purchase — and is the only provider that costs the visitor a
consent decision. Vercel's two are optional refinements of the first and a
Core Web Vitals source respectively.

**No paid analytics product is enabled by this codebase.** No GA 360, no
Vercel Analytics Plus, no session replay, no heatmaps, no marketing suite.
Nothing here changes a plan, a quota, or a spend setting.

#### The Vercel plan warning — read before enabling either Vercel flag

This is a commercial client website. **Vercel's Hobby plan is not a valid
production tier for commercial use**, and Vercel Web Analytics and Speed
Insights are plan-gated capabilities with their own quotas and costs. Neither
is free for this site, and this repository will not tell you whether the
project's plan provides them — `pnpm analytics:diagnose` reports
`provider.vercel.planVerified=no (not knowable from this repository)` and
means it.

Setting `NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS=true` does not purchase, enable,
or upgrade anything. It tells the application to load a script that Vercel
either serves or does not, based on what the project's plan actually
provides. If the capability is not enabled, the same-origin script 404s, no
data is sent, and nothing else on the page is affected.

The committed default is **off for both**, and the site is fully functional
that way. `pnpm launch:preflight -- production` reports them as warnings, not
blockers, and says so in those words.

Speed Insights is worth the conversation specifically because of Phase 12.
Reveal-on-scroll wrappers, staggered entrances, and parallax are the classic
source of real-user INP and CLS regressions that never reproduce on a
developer's machine: they are cheap on a desktop with a fast GPU and
expensive on a mid-range phone on a bad network. Field Core Web Vitals are
the only honest check on whether the site-wide motion system is costing
visitors anything. Cloudflare Web Analytics reports real-user performance too
and is a partial substitute.

### Architecture

```
src/analytics/
  config.ts                     provider enablement (server/Node only)
  routes.ts                     excluded routes + the URL policy
  events.ts                     the closed event contract + sanitizer
  streaming-service.ts          bounded service enum for outbound links
  consent.ts                    consent state, store, and persistence
  track.ts                      trackAnalyticsEvent — the one entry point
  csp.ts                        the exact CSP hosts each provider needs
  google-gtag.ts                every command GA4 is ever sent
  vercel-beacon.ts              Vercel's first-party endpoints + queue
  AnalyticsProviders.tsx        the single client boundary
  CloudflareAnalytics.tsx       the beacon
  VercelAnalytics.tsx           both Vercel clients
  GoogleAnalytics.tsx           the GA4 tag
  AnalyticsConsent.tsx          the preference surface
  AnalyticsPreferencesButton.tsx  the footer control
  useAnalyticsConsent.ts        the store binding
```

`<AnalyticsProviders />` is mounted **once**, in the root layout, as a
sibling of `MotionProvider` — never inside it. The Motion boundary is exactly
what Phase 12 left it. No Server Component became a Client Component, and no
route became dynamic: the boundary uses client-side hooks only, and the build
produces the same eight statically prerendered routes with all four providers
enabled as with none.

The environment is read in the root layout — a Server Component — and the
resolved, public-safe object is passed down as a prop.
`src/seo/__tests__/route-safety.test.ts` forbids every Client Component in
this repository from reading the environment directly, and analytics is not
an exception to that rule.

**Business logic does not depend on analytics.** No commerce, contact,
content, Sanity, server, SEO, or Motion module imports anything from
`src/analytics/`, and no API route does either — asserted in
`src/analytics/__tests__/analytics-boundary.test.ts`. If every provider fails
to load, the site is entirely unaffected.

### Consent

Three states: `unset`, `allowed`, `essential`.

- **GA4 is the only consent-gated provider.** It is not on the page at all
  until the visitor chooses "Allow analytics", so before that no request
  reaches Google and no `_ga` cookie can exist. That is a stronger guarantee
  than loading the tag with storage denied.
- **Cloudflare runs independently.** Its beacon sets no cookie, writes no
  storage, and builds no per-visitor or cross-site identifier — it counts
  page loads, not people.
- **Vercel's clients run on their own documented model** rather than being
  folded behind Google's consent state. Putting them there would be a claim
  this codebase cannot support.

Both of those last two are engineering judgements recorded so they can be
revisited as *advice*, rather than rediscovered as behaviour.

The preference is stored in `localStorage` under one key,
`beeka.analytics-consent`, holding one of two literal strings and nothing
else — no identifier, no timestamp, nothing that distinguishes one visitor
from another. `localStorage` rather than a cookie so the value is never
transmitted to the server; it is a browser-local UI preference and the server
has no business seeing it. Every access is wrapped, because blocked storage
must never be the thing that breaks a page.

`unset` and `essential` behave identically to every provider. They are kept
distinct only so the banner knows whether it has been answered: declining is
a decision, and re-prompting someone who declined would be a dark pattern.

#### The consent surface

A `region`, not a `dialog`: nothing is blocked, nothing is dimmed, there is
no focus trap, and the visitor can read the site, play a preview, and
complete a purchase without answering it. A focus trap is justified only when
a surface genuinely owns the interaction, and this one does not.

"Allow analytics" and "Essential only" are the same component, the same
variant, the same size, side by side. Neither is preselected, neither is
styled to be dismissed, and there is no "manage preferences" step that makes
declining slower than accepting. It is fixed to the bottom of the viewport
and dismissed by either choice; purchase and download controls live in page
content, never pinned to the viewport, so there is nothing for it to
permanently obscure. It animates nothing, so it is reduced-motion-safe by
construction, and it uses no Motion wrapper.

**No analytics event is emitted for either choice** — least of all for
declining.

A visitor can change their mind at any time from **Analytics preferences** in
the footer.

### What GA4 is and is not told

Every command sent to Google is in `src/analytics/google-gtag.ts` and asserted
in its tests. On initialisation:

- Consent Mode defaults with **every** storage type denied, then
  `analytics_storage` alone granted. `ad_storage`, `ad_user_data`, and
  `ad_personalization` stay denied — there is no code path that grants them.
- `allow_google_signals: false`, `allow_ad_personalization_signals: false`.
- `send_page_view: false`, replaced by our own page view per pathname.

Not implemented, deliberately: Google Ads linkage, remarketing, Google
Signals, enhanced conversions, user-provided data, advertising audiences,
`user_id`, `user_properties`, and Google Tag Manager. GTM would put a second,
externally-editable configuration surface in front of the property, and every
tag added through it would bypass the event contract this phase exists to
enforce.

The reason we send our own page view is `location.href`: GA4's automatic one
reports the full URL including any query string, and this site has a Checkout
return URL carrying a Stripe Session ID. Ours is built from origin +
pathname.

### Sensitive routes

On these prefixes **no provider is mounted at all**, and
`trackAnalyticsEvent` refuses to dispatch:

| Prefix | Why |
| --- | --- |
| `/purchase` | The Checkout return URL carries `?session_id=cs_…`, an identifier for one customer's purchase. |
| `/studio` | Authenticated, non-public, and the one path with no CSP. |
| `/design-system` | Internal reference page; its traffic is ours, not visitors'. |
| `/api` | Route Handlers render nothing. Listed so the intent is explicit. |

The phase brief offered a choice: exclude `/purchase/success`, or guarantee a
sanitized path-only value before analytics initialises. **The exclusion was
taken**, because it does not depend on any provider honouring a URL we hand
it, and cannot be undone by a provider's own page-view logic reading
`location.href` for itself. When two providers disagree about what a "page
location" means, the only reliable answer is that neither is present.

There are three enforcing layers, not one:

1. `AnalyticsProviders` mounts nothing on an excluded path.
2. `trackAnalyticsEvent` re-checks the live pathname at dispatch time, so a
   component that outlives a navigation cannot report from `/purchase`.
3. When any provider is enabled, `/purchase` additionally receives a second,
   analytics-free Content-Security-Policy. The browser enforces every CSP
   header it receives, so the two intersect: even if a bug mounted a provider
   there, its script would not load and its beacon would not send.

**Consequence, stated plainly:** `paid_download_requested` is instrumented at
both download call sites but **never actually reaches a provider**, because
downloads only ever happen on `/purchase/success`. That is the honest cost of
choosing the safer exclusion, it is not a bug, and both the call-site
comments and `pnpm analytics:diagnose` say so. The call sites stay because
that is where the event belongs the day the return URL no longer carries a
Session ID.

`src/analytics/__tests__/routes.test.ts` additionally asserts that the
analytics exclusion list covers every prefix `src/seo/routes.ts` treats as
non-public, so adding a route there cannot silently leave it tracked here.

### The URL policy

Analytics sees a **pathname and nothing else**. No query string, no fragment,
no `location.href`. `analyticsPathname` discards everything from the first
`?` or `#`, and accepts a full URL as input so that a caller who hands over
`location.href` by mistake gets a path rather than a leak.

### The event contract

Six approved events, a fixed set of properties each, and a validator per
property. `sanitizeAnalyticsEvent` is the only way into the provider layer:
an unknown event name is rejected, an undeclared property is dropped, and a
declared property that fails its validator rejects the whole event.

| Event | Properties | Fired when |
| --- | --- | --- |
| `audio_preview_started` | `albumSlug`, `trackId` | Playback actually began — the engine reached `playing`. Once per track per preview session. |
| `album_checkout_started` | `albumSlug` | The visitor pressed the full-album buy action. |
| `track_checkout_started` | `albumSlug`, `selectedTrackCount` | The visitor pressed the buy action for a track selection. |
| `contact_form_sent` | `inquiryType` | The server confirmed delivery, and the submission was not silently discarded as spam. |
| `paid_download_requested` | `purchaseType` (`album`\|`track`) | A verified purchaser clicked a download. **Never dispatched — see above.** |
| `outbound_streaming_clicked` | `service` | A published streaming link was clicked. |

Beyond the per-property validators, **every string value** must also pass
`isSensitiveValue`, which rejects anything carrying the shape of a secret or
an identifier: Stripe object IDs (`cs_`, `price_`, `prod_`, `cus_`, …), email
addresses, URLs, anything containing `/` or `\` (an R2 object key is
`albums/<slug>/…`), file extensions, whitespace (a name or a message body),
and anything over 64 characters.

That second guard is what makes the privacy claim structural. The guarantee
that a Session ID cannot reach a provider does not rest on every future call
site passing the right thing — it rests on `cs_test_…` being
*unrepresentable* in this layer regardless of which property it is smuggled
into. `src/analytics/__tests__/events.test.ts` proves it for session IDs,
price IDs, product IDs, customer IDs, webhook secrets, emails, object keys,
signed URLs, Checkout URLs, filenames, visitor names, and message bodies.

Outbound links send a **service**, never a URL: `classifyStreamingService`
maps a link to one of seven fixed values from its host, with the label as a
fallback, so no arbitrary destination and no tracking parameter can travel
with the event. Only published streaming links are instrumented — there is no
site-wide outbound-link tracker, and the footer's social links are not
counted.

#### Never sent, to any provider

Visitor name, email, or message; Stripe Session, Price, Product, or Customer
IDs; payment method; webhook data; R2 object keys; private filenames;
presigned or Checkout URLs; Sanity private identifiers; authentication
information; application-collected IP addresses; full query strings. No email
is hashed, no application user ID is created, no cross-site identifier
exists, no visitor is fingerprinted, no session is replayed, no form input is
recorded, and no analytics identifier is ever put into commerce metadata.

#### Deliberately not implemented

- **`track_selection_changed`** — offered as optional. A checkbox is toggled
  many times per visit, and the resulting event stream answers nothing
  `track_checkout_started` does not answer better.
- **GA4 ecommerce and revenue analytics** — no `purchase`, `add_to_cart`, or
  `begin_checkout` ecommerce payloads, no `transaction_id`, `value`,
  `items[]`, or transaction currency. The checkout-*start* events are
  sufficient for V1. Purchase revenue should only ever be reported from a
  server-authoritative source — the verified Stripe webhook — and a
  client-side `purchase` event fired after a redirect is both duplicable and
  forgeable. A later phase may add it properly.

#### Provider dispatch

- **Cloudflare** receives no custom events at all. Its product is aggregate
  traffic; bending it into a behavioural event pipe would be using it for
  something it is not for.
- **Vercel Web Analytics** receives approved events whenever it is enabled,
  through its own documented `window.va("event", …)` queue.
- **GA4** receives approved events only while consent is `allowed`.

`trackAnalyticsEvent` never throws and never returns a failure. It is called
from handlers that start a Stripe Checkout, submit a contact message, and
request a paid download; an analytics fault must be invisible to all three.
Each step is individually guarded and a provider that throws is skipped
without affecting the others. Nothing is queued: an event fired before a
provider registered is dropped rather than replayed, because holding payloads
in memory waiting for a provider that may never arrive is how analytics
layers grow a buffer of user data.

#### Why the contact event needs its own spam check

`POST /api/contact` answers `200 {ok:true}` to a honeypot hit and to an
implausibly fast submission — deliberately, because telling a bot which
control caught it is free tuning information. That response is
indistinguishable from a real delivery, so the browser cannot learn the
difference from the server, and must not be given a way to: any difference
the browser can observe, the bot can observe too.

`isCountableContactConversion` therefore applies the *same two rules*
locally, against values the browser already has. A real visitor never trips
either. A bot gets the identical 200 and the identical UI, and is simply not
counted. No contact semantics changed.

### Content-Security-Policy

Hosts are added **only for the providers a given build enables**. Nothing is
allow-listed "just in case", no wildcard is introduced, and `'unsafe-eval'`
remains development-only.

| Provider | Added to the policy |
| --- | --- |
| Cloudflare | `script-src https://static.cloudflareinsights.com`; `connect-src https://cloudflareinsights.com` |
| Vercel (both) | **Nothing.** Both scripts are served from this origin (`/_vercel/…`) and both report to same-origin endpoints — `'self'` already covers all four. |
| GA4 | `script-src https://www.googletagmanager.com`; `connect-src` the two collect endpoints plus the tag host; `img-src https://www.google-analytics.com` for the pixel fallback |

Deliberately absent for GA4: `doubleclick.net`, `googleadservices.com`,
`googlesyndication.com`, and every other advertising endpoint. Those are what
Google Signals, remarketing, and Ads conversion linking need — all of which
this integration switches off. Their absence is a second, enforcing layer
over that configuration: if an advertising feature were ever switched on by
accident, the browser would block its requests.

Studio is untouched. It has no CSP at all, deliberately (see the note in
`next.config.ts`), and analytics does not run there.

> **These values are read at build time.** Changing an analytics environment
> variable requires a **rebuild**, not just a restart — otherwise the
> provider's script will be blocked by a policy that predates it.

### Performance

- **Dependencies added: none.** Vercel serves both of its clients from the
  deployment's own origin, and the npm packages are thin wrappers that inject
  those same two script tags plus a queue shim. Doing it directly means
  nothing to carry for a capability that may never be switched on, nothing in
  the bundle when the flags are off, and no CSP change at all.
- **Network requests with nothing configured: zero.**
- **Fully enabled:** two third-party scripts (Cloudflare beacon, GA4 tag) and
  two same-origin scripts, plus their beacons. Every one is `async` or
  `defer`; a script inserted into a live document executes asynchronously
  regardless, so none can block rendering or delay the LCP image.
- **Before consent:** Cloudflare and both Vercel clients. **After "Allow
  analytics":** GA4 additionally. **After "Essential only":** no change from
  before consent — GA4 is never loaded.
- **Static rendering is unchanged.** The same eight routes prerender with all
  four providers enabled as with none; verified by building both ways.
- **No Server Component became a Client Component.** One new client boundary
  in the root layout (analytics), plus two small ones: the footer's
  preferences button and the album page's streaming link.
- **Motion is unchanged.** Analytics mounts outside `MotionProvider`, uses no
  Motion wrapper, and animates nothing.

### `pnpm analytics:diagnose`

Read-only. Makes **no network request of any kind** — it cannot contact
Cloudflare, Vercel, or Google, and cannot send a beacon or create anything.
The site token and measurement ID are masked to their first and last four
characters; no secret is read at all, since every variable involved is a
`NEXT_PUBLIC_` value that already ships to the browser.

It reports per-provider configured/enabled state, the shape validity of each
identifier, the excluded route prefixes, whether query strings are
sanitized, whether the event contract is closed, and one summary word:
`ready`, `partial`, `disabled`, or `blocked`.

It warns about: a Vercel capability not enabled; a malformed token or
measurement ID; a missing production origin; and analytics switched on
outside production. It **blocks** — the only non-zero exit — if a privacy
guarantee fails, or if the Cloudflare Web Analytics token is byte-identical
to an R2 credential, since that value is server-only and this one ships to
every browser.

The privacy checks are executable, not assertions about files: they run the
real sanitizer against real hostile input and the real exclusion list against
real paths, every time.

### Launch preflight

`pnpm launch:preflight` folds the same evaluation in. Analytics configuration
is **never blocking** — a site with no analytics is a working, launchable
site, and refusing to ship one over a missing measurement ID would be the
gate misrepresenting its own importance. Unconfigured providers warn.

The one exception is not about configuration: a confirmed privacy defect —
the event layer accepting a Stripe Session ID, an email address, an object
key, or a signed URL; the event contract no longer being closed; a sensitive
route no longer excluded; a query string surviving sanitization; or a server
credential published as the Web Analytics token — **blocks the launch**.

The production summary line distinguishes each capability:

```
analyticsReadiness=disabled cloudflare=disabled vercelAnalytics=unavailable
speedInsights=unavailable ga4=disabled consent=ready sensitiveRoutePrivacy=ready
```

### Environment variables

See `.env.example` for the full annotated block. All are `NEXT_PUBLIC_` and
all are public identifiers that grant nothing; none is a secret.

```
NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN=
NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS=false

NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS=false
NEXT_PUBLIC_ENABLE_VERCEL_SPEED_INSIGHTS=false

NEXT_PUBLIC_GA_MEASUREMENT_ID=
NEXT_PUBLIC_ENABLE_GOOGLE_ANALYTICS=false

NEXT_PUBLIC_ANALYTICS_ALLOW_IN_DEVELOPMENT=
```

A provider runs only when its flag is exactly `true`, its identifier is
present and shape-valid, **and** the runtime is production. The last variable
is the escape hatch for the manual QA below; it has no effect under
`NODE_ENV=test`, so the test suite can never emit analytics traffic.

### Provider setup (manual, not yet done)

Account ownership should ultimately belong to Andre and Renee or their
business, with developer access granted separately — the same principle as
the Stripe, Cloudflare, and Resend accounts in the launch checklist.

**Cloudflare Web Analytics**

1. Sign in to the Cloudflare dashboard.
2. Go to **Analytics & Logs → Web Analytics**.
3. **Add a site**, entering the production hostname.
4. Choose the **JS beacon** integration. Cloudflare DNS proxying is *not*
   required and should not be set up for this.
5. Copy the **site token** (32 hex characters).
6. Set `NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN` and
   `NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS=true` in the production
   environment. Never paste an R2 credential or a Cloudflare API token here.
7. **Redeploy** — the CSP is built at build time.
8. Visit the production site, then confirm the page view appears in the Web
   Analytics dashboard (allow a few minutes).

**Vercel**

1. Open the **production** Vercel project.
2. Confirm the account and plan are appropriate for a commercial site.
   Hobby is not. **Do not upgrade a plan as part of this step** — that is the
   owners' commercial decision.
3. If Web Analytics is available and wanted: enable it in the project's
   **Analytics** tab.
4. If Speed Insights is available and wanted: enable it in the project's
   **Speed Insights** tab. It is a separate toggle.
5. Set only the flags for what you actually enabled, and redeploy.
6. Confirm data appears in the corresponding tab after real traffic.

**Google Analytics 4**

1. Use (or create) a Google Analytics account **owned by Andre and Renee or
   their business**.
2. Create a **GA4 property**.
3. Create **one web data stream** for the production hostname.
4. Copy the **`G-XXXXXXX` measurement ID**.
5. Do **not** link Google Ads.
6. Do **not** enable user-provided data, enhanced conversions, or Google
   Signals.
7. Set `NEXT_PUBLIC_GA_MEASUREMENT_ID` and
   `NEXT_PUBLIC_ENABLE_GOOGLE_ANALYTICS=true` in the production environment,
   and redeploy.
8. Verify the consent behaviour below.
9. With analytics allowed, confirm navigation appears in **Reports →
   Realtime**.
10. With "Essential only", confirm **no** GA traffic is sent.

### Manual analytics QA

Not yet performed — no analytics provider is configured for any environment,
and there is no production deployment. Run this once the accounts above
exist. To do it locally, set `NEXT_PUBLIC_ANALYTICS_ALLOW_IN_DEVELOPMENT=true`
and **unset it afterwards**; with it on, your browser sends real beacons to
real properties.

Open DevTools with the **Network** tab filtered to `Fetch/XHR, JS, Img` and
the **Application → Storage** panel to hand.

**Before any choice**

1. Load the home page. In Network, confirm `beacon.min.js` (Cloudflare) and
   `/_vercel/insights/script.js` load if those are enabled.
2. Confirm **no** request to `googletagmanager.com`.
3. In Application → Cookies, confirm there is **no** `_ga` or `_ga_*` cookie.
4. In Application → Local Storage, confirm the only site key is
   `beeka.analytics-consent`, and that it is absent until you choose.
5. Confirm the banner is readable, both buttons are reachable by <kbd>Tab</kbd>
   and activate with <kbd>Enter</kbd> and <kbd>Space</kbd>, and the page
   behind it scrolls and works normally.

**After "Allow analytics"**

6. Confirm `gtag/js?id=G-…` now loads.
7. Confirm `_ga` cookies appear.
8. Navigate to another page **client-side** (a nav link) and confirm one
   `page_view` per navigation in the `collect` requests — then reload and
   confirm one more, not two.
9. Open a `collect` request's payload. Confirm `dl`/`page_location` is
   origin + path with **no** query string.
10. In GA4 **Realtime**, confirm the pages appear.

**After "Essential only"** (reopen from the footer)

11. Confirm no further `collect` requests are sent.
12. Reload and confirm `gtag/js` does **not** load at all.
13. Confirm the site behaves identically: audio plays, checkout starts,
    contact submits, downloads work.

**Each event, with analytics allowed**

14. Play a preview → one `audio_preview_started`. Pause and resume → **no**
    second one. Let it play on → no repeats from progress updates.
15. Press **Buy Album** → one `album_checkout_started` before the redirect.
    Cancel back → no duplicate.
16. Select two tracks, press **Buy 2 tracks** → one `track_checkout_started`
    with `selectedTrackCount: 2`.
17. Submit the contact form successfully → one `contact_form_sent` with only
    `inquiryType`.
18. Click a streaming link → one `outbound_streaming_clicked` with a service
    name, **not** a URL.
19. Complete a test purchase, land on `/purchase/success`, click **Download**
    → confirm **no** analytics request of any kind is made from that page.

**Sensitive pages, explicitly**

20. Load `/purchase/success?session_id=cs_test_…`: confirm **no** analytics
    script loads and **no** beacon is sent.
21. Load `/studio` and `/design-system`: same.

**Inspect the payloads**

22. Across every request above, search the payloads for `session_id`,
    `cs_test`, `price_`, `prod_`, your email address, your name, the message
    you typed, `.zip`, `.flac`, `albums/`, and `X-Amz-Signature`. None should
    appear anywhere.

### Future work

Server-authoritative purchase analytics — reporting verified revenue from the
Stripe webhook rather than from a client redirect — is the natural next step
if the owners want it. It is deliberately not V1: see "Deliberately not
implemented" above.

## Current integration status

- The public UI (all routes above) is complete and reads through
  `src/content/`, which falls back to `src/data/*.ts` placeholder content
  whenever Sanity is unconfigured, empty, or unreachable.
- Search, sharing, and indexing behaviour is complete — see
  [Search, sharing, and indexing](#search-sharing-and-indexing-phase-10).
- The analytics layer is complete and **entirely switched off** — see
  [Analytics](#analytics-phase-13). Turning it on is an accounts-and-
  environment step (Cloudflare Web Analytics, a client-owned GA4 property,
  and a decision about the Vercel plan), not an engineering one.
- What remains before launch is **content and accounts**, not engineering:
  see [Owner handoff](#owner-handoff) and
  [Real content still required from Andre and Renee](#real-content-still-required-from-andre-and-renee).

## Real content and assets still required

> For the launch-ordered version of this list — split into required,
> recommended, and post-launch — see
> [Real content still required from Andre and Renee](#real-content-still-required-from-andre-and-renee).
> `pnpm content:preflight -- production` reports the same gaps against the
> live dataset.

- Final artist and band photography to replace placeholder frames across
  the homepage, about, albums, across-the-years, and gallery pages.
- Final album artwork (currently placeholder `4/5` frames).
- Confirmed collaboration history (names, eras, relationships) from the
  artists.
- Confirmed pricing, formats, and release dates per album.
- Confirmed donation-commitment terms and tax-statement wording (legal
  review required before publication).
- Real social/streaming URLs.
- Approved MP3 preview excerpts (30–90 s), uploaded per track in Studio, if
  the artists want track previews live — see
  [Public audio previews](#public-audio-previews). Nothing is uploaded yet.
- Real press URLs for any story currently marked "not yet available."
- A live Sanity project (env vars in `.env.local`) and a seeded/populated
  dataset before page-wiring can be tested end-to-end.

## Deferred work

Not implemented, and explicitly out of scope for the current phase:

- Wiring public pages to `src/content/` (Sanity) instead of `src/data/`
- Draft-mode preview, Visual Editing, and the Presentation tool
- Live payments of any kind (Phase 7D added test-mode webhook verification
  and fulfillment only — see
  [Phase 7D: Stripe webhook and secure digital-download fulfillment](#phase-7d-stripe-webhook-and-secure-digital-download-fulfillment))
- Customer accounts, account-based purchase history, and a durable order
  database — Phase 7D's entitlement model is the paid Stripe Session itself,
  not a database row (see "V1 Session-based entitlement model" above)
- A cross-album cart, a persistent cart, or a cart page of any kind
- Per-track ZIPs, dynamically generated combined archives, or any bulk
  "download all" action — a multi-track purchase delivers one link per track
- Commerce email of any kind, including resend-download and receipt emails
  (the Resend integration added in Phase 9 serves the contact form only)
- Durable webhook event-id deduplication (requires a persistent store)
- Any storage of contact submissions — no database, admin inbox, or CRM
- A customer auto-response to a contact submission (not implemented; would
  be its own phase)
- CAPTCHA / Turnstile on the contact form — not justified without a measured
  abuse problem
- Authentication
- Newsletter signup, SMS, live chat
- GA4 ecommerce and revenue analytics — no `purchase`, `add_to_cart`, or
  `begin_checkout` payloads, no `transaction_id`, `value`, `items[]`, or
  transaction currency. The checkout-*start* events are V1; verified revenue
  belongs to a server-authoritative phase driven by the Stripe webhook. See
  [Analytics](#analytics-phase-13).
- Session replay, heatmaps, and any paid analytics product

### Known limitations

- `albumFormat.formatType: "other"` and `pressEntry` body content for
  external entries are modeled in the schema but not yet consumed by any
  normalizer/UI contract — the frontend types only support vinyl/CD/digital
  formats and don't render externally-sourced article bodies.
- `AlbumCredits` on the frontend is a fixed four-field shape (written/
  produced/engineered/band); the Sanity schema instead models an open list
  of role/name credit entries. The normalizer matches entries by role-name
  keyword, which is a reasonable default but not a guaranteed mapping for
  unusual role names.
- **No durable order/entitlement record.** A paid test Checkout Session is
  the entitlement itself, for as long as that Session remains genuinely
  paid (per Stripe) and the album/format it references still permits
  digital fulfillment *today* — see "Historical Price policy" above for why
  a later Sanity price change does **not** by itself invalidate a past
  purchase. There is no independent, permanent "this customer bought this
  album" record anywhere. This is an explicit, documented scope boundary,
  not an oversight — see "Accepted V1 limitations" above.
- **No webhook event-id deduplication.** Safe by design (the webhook makes
  no mutation), but not the same guarantee a persistent-store-backed
  deduplication table would give a future phase with real fulfillment side
  effects.
- **Rate limiting is per-instance, not global.** See "Rate limiting" above
  — a client whose requests are load-balanced across multiple serverless
  instances can exceed the stated limit by roughly a factor of the instance
  count.
- **R2 integrity checks are shape/plausibility checks, not a cryptographic
  guarantee.** Object existence, content type, and size (including a
  zero-byte and an implausibly-large-object rejection) are verified before
  every download; a same-size, same-type file swap would not be caught.
  See "R2 object integrity policy" above for pre-launch file verification
  guidance.

## Validation commands

```bash
pnpm install
pnpm lint                     # eslint
pnpm typecheck                # tsc --noEmit
pnpm build                    # production build (public UI + /studio)
pnpm sanity:schema:extract    # regenerate schema.json
pnpm sanity:typegen           # regenerate sanity.types.ts
pnpm sanity:seed              # dry run only by default — see Seed workflow
pnpm commerce:diagnose        # digital-commerce configuration report — see Digital commerce architecture
pnpm commerce:diagnose -- --connect  # adds read-only Stripe/R2 connectivity probes
pnpm commerce:diagnose-tracks # individual-track commerce report — see Individual-track commerce
pnpm commerce:diagnose-tracks -- connect  # adds bounded read-only R2 HEAD probes
pnpm commerce:r2-download-test -- --album the-long-room --format digital  # R2 presigned-download proof
pnpm commerce:preflight -- test  # production-readiness diagnostic — see "pnpm commerce:preflight" above
pnpm audio:diagnose           # public preview-audio report — see Public audio previews
pnpm audio:diagnose -- check  # adds bounded read-only HEAD probes of each preview URL
pnpm audio:test-clip          # generate a harmless local test clip (git-ignored)
pnpm contact:diagnose         # contact-delivery configuration report — read-only, no network
pnpm contact:diagnose -- --send-test  # sends ONE real test email to the configured recipient
pnpm analytics:diagnose       # analytics provider/consent/privacy report — read-only, no network
pnpm content:preflight -- development # content-readiness audit, development expectations
pnpm content:preflight -- production  # content-readiness audit, launch expectations (BLOCKED today)
pnpm launch:preflight -- test         # master launch gate, test expectations
pnpm launch:preflight -- production   # master launch gate, launch expectations (BLOCKED today)
pnpm test                     # focused Checkout/webhook/fulfillment/preview/contact/SEO tests (vitest)
```

### `pnpm content:preflight`

Audits every piece of content the public site renders — including the
placeholder fallbacks — and reports what stands between the current state and
a real launch. It reads through `@/content`, the same layer the pages use, so
it cannot disagree with what a visitor would see. The rules are pure functions
in `src/launch/content-readiness.ts` and are unit-tested.

| Mode | Behaviour |
| --- | --- |
| `development` | Only genuinely broken things block (unusable album slug, preview enabled with no source). Placeholder content is expected and reported as informational. |
| `production` | Placeholder content, unverified claims, Stripe test mode, missing artwork, missing alt text, and inert links all block. |

Reported per document: existence, published state, verification state, title,
slug validity, description, artwork, alt text, release year, track listing,
preview readiness and clearance, commerce mode, pricing confirmation, donation
confirmation, credits, streaming and press link readiness, photographer
credits, contact address, and social links.

Safety: read-only; no Stripe, R2, or third-party call of any kind; the contact
address is masked (`j…@example.com`); no preview URL, object key, Stripe ID,
or price is ever printed; **no individual collaborator is ever named**, since
those relationships are unconfirmed — only a count is reported.

External URLs are checked for shape and for placeholder hosts only. Live
reachability is deliberately **not** probed: a network probe in a launch gate
is flaky (rate limits, geo-blocking, bot filtering all produce false
failures), and a link that resolves today can rot tomorrow. Link checking is a
manual QA item.

### `pnpm launch:preflight`

The master gate. Aggregates configuration readiness — site URL, indexing
behaviour, CMS, Stripe key mode, webhook secret, R2, contact delivery, audio
previews — with the content readiness above, and reports one verdict.
`test` is this command's spelling of the content layer's `development` mode.

TypeScript, ESLint, Vitest, and the production build are **not** run from
here; the command prints them instead. Shelling out to a build tool from
inside `sanity exec` is fragile, and a gate that silently half-ran a check is
worse than one that tells you what to run.

Safety: read-only, and makes **no network request at all**. Creates no Stripe
Product or Price, no webhook endpoint, no R2 object, no DNS record, and no
Sanity document.

**Current results (2026-08-06):**

```
pnpm launch:preflight -- test        → READY   (2 warnings)
pnpm launch:preflight -- production  → BLOCKED (5 deployment + 62 content blockers)
```

The production result is correct and expected — see
[Current production blockers](#current-production-blockers).

### Stripe CLI local setup (webhook testing)

The webhook route (`POST /api/stripe/webhook`) needs a real signed event to
test locally. The [Stripe CLI](https://stripe.com/docs/stripe-cli) forwards
your account's test-mode events to your local server:

```bash
# 1. Install the Stripe CLI, then authenticate once per machine:
stripe login

# 2. In a separate terminal, forward events to your local dev server:
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

`stripe listen` prints a temporary signing secret, e.g.
`whsec_1234...` — copy it into `STRIPE_WEBHOOK_SECRET` in `.env.local`, then
restart `pnpm dev` so the new value is picked up. **This secret changes
every time the listener is stopped and restarted** — re-copy it each time,
and never commit it.

If the Stripe CLI isn't available, the webhook route still exists and can
be pointed at a real Stripe test-mode webhook endpoint configured from the
Stripe Dashboard against a deployed preview URL later — that isn't required
to complete this phase, since `authorizeDigitalDownload` re-verifies
directly against Stripe on every download request regardless of whether the
webhook fired.

### Manual webhook and download test procedure

Terminal 1:

```bash
pnpm dev
```

Terminal 2:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

Then:

1. Copy the listener's `whsec_...` into `.env.local` as `STRIPE_WEBHOOK_SECRET`.
2. Restart `pnpm dev`.
3. Complete a Stripe test Checkout from `/albums/the-long-room` (Digital →
   Buy Album → Stripe test card `4242 4242 4242 4242`).
4. Confirm the Stripe CLI terminal reports `checkout.session.completed`
   delivered successfully.
5. Confirm the webhook endpoint returned a `2xx`.
6. Confirm the `pnpm dev` terminal shows sanitized development log lines
   (event type, masked event/session id, verification outcome) — never a
   full Session, price ID, R2 key, or signed URL.
7. Confirm `/purchase/success` shows the **Download Album** action.
8. Click **Download Album**.
9. Confirm the dummy ZIP downloads.
10. Confirm the filename is `the-long-room.zip`.
11. Confirm the ZIP opens (it's the Phase 7A dummy test object).
12. Confirm the R2 bucket is still private (no public URL works).
13. Wait past the link's expiration (~300 seconds) and confirm the old
    signed URL no longer works.
14. Click **Download Album** again and confirm a new short-lived link is
    generated successfully.
15. Replay the same webhook event from the Stripe CLI (`stripe events
    resend <event id>` or re-trigger from the Dashboard) and confirm it
    remains harmless — a `2xx` response, no error, no duplicate side effect
    (there is none to duplicate).

### Manual negative tests

- **Cancelled Checkout produces no download**: start Checkout, cancel on
  Stripe's page, confirm `/albums/the-long-room?checkout=cancelled` shows
  no Download Album action anywhere.
- **Unpaid Session produces no download**: not reachable through the normal
  UI flow in test mode with a successful test card; conceptually, an open
  or unpaid Session's success-page state never renders Download Album (see
  `STATE_COPY` in `src/app/purchase/success/page.tsx`).
- **Editing `session_id` in the URL produces no download**: change one
  character of a real paid session's ID in the address bar and reload —
  expect an invalid/mismatch state, no Download Album action.
- **Removing `session_id` produces no download**: visit `/purchase/success`
  with no query string — expect the invalid-session state.
- **A random `cs_test_...` value produces no download**: fabricate a
  syntactically valid but nonexistent Session ID — expect the
  session-not-found state.
- **Vinyl/CD still cannot create Checkout**: unchanged from Phase 7C —
  confirm no `POST /api/checkout` fires for a physical format.
- **Foreign-origin `POST /api/download` is rejected**: `curl -X POST
  localhost:3000/api/download -H "Content-Type: application/json" -H
  "Origin: https://evil.example.com" -d '{"sessionId":"cs_test_..."}'` —
  expect `403`.
- **Disabling "Download enabled" in Sanity prevents fulfillment**: toggle
  it off for The Long Room's digital format in Studio, then attempt
  Download Album against an existing paid Session — expect a sanitized
  unavailable/denied state, not a download.
- **Temporarily renaming the R2 object** (e.g. via the Cloudflare dashboard,
  not application code) causes a safe "unavailable" message rather than a
  broken download or an exposed error — do not do this against a real
  music file, only the Phase 7A dummy test object.

### Manual contact test procedure

Exercises the contact form end to end, first unconfigured (proving it fails
honestly) and then configured (proving it actually delivers).

```bash
pnpm dev
```

**Part 1 — with contact email unconfigured** (leave `RESEND_API_KEY`,
`CONTACT_TO_EMAIL`, and `CONTACT_FROM_EMAIL` empty in `.env.local`):

1. Open `http://localhost:3000/contact` and scroll to the form.
2. Submit it empty. Expect four field errors, focus on the error summary,
   and **no** network request in the Network panel.
3. Enter an invalid email (`alice@example`) and a 3-character message.
   Expect field-specific errors, still no request.
4. Fill the form validly and submit. Expect a `POST /api/contact` returning
   **503**, the "Your message was not sent" panel with the
   delivery-unavailable copy, and every value still in place.

**Part 2 — with contact email configured** (see
[Local testing](#local-testing) for the sandbox-sender setup, then restart
`pnpm dev`):

5. Run `pnpm contact:diagnose` and confirm `contactRouteReady=true` with no
   blocking reasons.
6. Submit a valid message containing `5 < 6 & <script>alert(1)</script>` and
   two paragraphs. Expect **200**, the "Message sent" panel, and the fields
   cleared.
7. Check the `CONTACT_TO_EMAIL` inbox: the message should have arrived with
   subject `Beeka website inquiry — <type>`, the visitor's details, and the
   `<script>` rendered as **literal text**, not executed or stripped.
8. Hit Reply in the mail client and confirm the To address is the visitor's,
   not `CONTACT_FROM_EMAIL`.
9. Check the terminal log line: `outcome=sent`, a masked
   `email=a…e@example.com`, and **no** name, message, key, or recipient.
10. **Honeypot**: in DevTools, set the hidden `companyWebsite` input's value
    to anything, then submit. Expect a success panel, **no** email, and
    `outcome=spamHoneypot` in the terminal.
11. **Rate limit**: submit six times in quick succession. Expect the sixth
    to return 429 with the rate-limited copy and a `Retry-After` header.
12. **Duplicate click**: submit and click the button again immediately.
    The button should be disabled while pending and only one email arrives.
13. **Foreign origin**: `curl -X POST localhost:3000/api/contact -H
    "Content-Type: application/json" -H "Origin: https://evil.example" -d
    '{}'` — expect `403`.
14. **Mobile**: at a 360 px viewport, confirm no horizontal scroll and
    comfortable tap targets.
15. **Keyboard only**: complete and submit the entire form with Tab/Enter
    only, confirming the hidden honeypot is never focused and the result is
    announced.
16. Confirm commerce (`/albums/the-long-room` → Checkout) and audio previews
    still behave as before.

## Manual test matrix

A concise final matrix for exercising the whole system by hand. None of
these have been run as part of an automated report — treat each row as a
checklist item, not a claim that it has already passed.

### Checkout

| Case | Expected result |
| --- | --- |
| Success | Stripe test Checkout opens, test card completes, redirect to `/purchase/success` shows Test payment confirmed |
| Cancel | Return to the album page with a "Checkout was cancelled" notice, no payment recorded |
| Declined card | Stripe's own Checkout page shows the decline; no Session reaches `validPaid` |
| Duplicate click | Button disables while pending; at most one Checkout Session is created (see "Checkout idempotency decision") |
| Network failure | `PurchasePanel` shows a sanitized retryable error, no partial/broken state |
| Wrong origin | `POST /api/checkout` from a foreign Origin returns `403` (verify with `curl`, not the browser UI) |
| Rate limit | 11th Checkout attempt from the same client within 10 minutes returns `429` with `Retry-After` |

### Webhook

| Case | Expected result |
| --- | --- |
| Valid completed | Stripe CLI reports successful delivery; app logs show sanitized verification success |
| Duplicate delivery | Replaying the same event via the Stripe CLI/Dashboard remains harmless, still `2xx` |
| Invalid signature | Tampering with the payload/signature returns `400` |
| Missing secret | Unsetting `STRIPE_WEBHOOK_SECRET` and restarting returns `503` for any delivery |
| Temporary server failure | Not independently reproducible without simulating a Stripe outage — covered by the automated retryable-503 test instead |
| Unsupported event | An unrelated event type (e.g. `payment_intent.created`) returns `200` without touching verification |

### Download

| Case | Expected result |
| --- | --- |
| Valid paid Session | Download Album succeeds, correct filename, ZIP opens |
| Invalid Session | Malformed `session_id` in the URL shows the invalid-session state, no download |
| Unpaid Session | Not reachable via the normal successful-test-card flow; conceptually covered by `validUnpaid` never rendering Download Album |
| Current download disabled | Disabling "Download enabled" in Sanity blocks a historical paid Session's download |
| Missing R2 object | Renaming the (dummy, test-only) object causes a safe unavailable message |
| Size mismatch | Configuring an incorrect `approxFileSizeBytes` in Sanity blocks the download with a sanitized error |
| Expired signed URL | Wait past the ~300s expiry; the old URL no longer works |
| Generate replacement link | Clicking Download Album again produces a new working link from the same paid Session |

### Deployment

| Case | Expected result |
| --- | --- |
| Local Stripe CLI | `stripe listen --forward-to localhost:3000/api/stripe/webhook` delivers successfully |
| Preview webhook | A Stripe Dashboard test webhook endpoint pointed at a preview URL delivers successfully with that preview's own secret |
| Production webhook | A Stripe Dashboard webhook endpoint pointed at the production URL delivers successfully with the production secret |
| Test-mode environment | `pnpm commerce:preflight -- test` reports `READY` (or only expected warnings) |
| Live-mode environment | `pnpm commerce:preflight -- live` reports every blocking gap truthfully before any live key is added |

### Contact form

| Case | Expected result |
| --- | --- |
| Missing/invalid fields | Field errors appear, focus moves to the error summary, no request is sent |
| Valid submit, email unconfigured | "Your message was not sent" with the delivery-unavailable copy; values retained |
| Valid submit, email configured | "Your message was sent successfully"; the message arrives in `CONTACT_TO_EMAIL` |
| Reply-To | Replying in the mail client addresses the visitor, not the site sender |
| HTML characters | A message containing `<script>` and `&` renders as literal text in the email, not markup |
| Honeypot | Filling the hidden `companyWebsite` field returns a success state but delivers nothing (check the log for `outcome=spamHoneypot`) |
| Rate limit | The 6th submission within an hour from the same client shows the rate-limited copy |
| Duplicate click | The submit button is disabled while pending; only one email arrives |
| Success clears the form | Fields empty only after a confirmed send; retained after any failure |
| Mobile width | 360 px viewport: no horizontal scroll, inputs are comfortably tappable |
| Keyboard only | The whole form is completable and submittable by keyboard; the honeypot is never focused |

## Phase 9 contact launch checklist

The concrete, ordered steps for making contact delivery live. Each step is a
real-world action outside this codebase except where noted.

1. **Create the permanent email-provider account.** Sign up at
   [resend.com](https://resend.com) under an account the band (or its
   technical administrator) permanently owns — not a personal account
   belonging to a contributor.
2. **Verify the sending domain.** Add the site's domain under Resend →
   Domains. Do not skip this: the sandbox sender only delivers to the
   account owner's own address.
3. **Add the DNS records.** Publish the SPF/DKIM records Resend generates at
   the domain's DNS host, plus DMARC if the domain has a policy. Wait for
   Resend to report the domain **Verified**.
4. **Choose the final sender address**, e.g. `website@<domain>` — an address
   on the verified domain. This is what `CONTACT_FROM_EMAIL` becomes.
5. **Confirm Andre and Renee's destination address** with them directly, and
   confirm they can and will access that inbox. This becomes
   `CONTACT_TO_EMAIL`.
6. **Add the production environment variables** on the host:
   `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`, optional
   `CONTACT_FROM_NAME`, and a correct `NEXT_PUBLIC_SITE_URL` (required —
   without it the route rejects every submission in production).
7. **Deploy.**
8. **Send a controlled test message** through the live form (or
   `pnpm contact:diagnose -- --send-test` against the production
   environment).
9. **Confirm inbox delivery** — that the message actually arrived, not just
   that the form reported success.
10. **Confirm Reply-To** by hitting Reply and checking the address is the
    test visitor's, not the site sender's.
11. **Check spam placement.** If it landed in spam, revisit step 3 (DMARC
    alignment is the usual cause) before launch.
12. **Test mobile and keyboard behavior** on a real device — see the contact
    rows in the manual test matrix above.
13. **Document who monitors inquiries**, how often, and who covers absences.
    A working form nobody reads is worse than no form.

## Phase 7F launch checklist

The concrete, ordered steps for going live — not automated, not to be
merged/executed casually. Each step is a real-world action outside this
codebase except where noted.

1. Confirm permanent Stripe account ownership.
2. Complete Stripe identity/business verification.
3. Configure payout bank account.
4. Invite technical administrator.
5. Create live Products and Prices (in Stripe's live mode — see ".env.example"
   for why live objects have different IDs than test ones).
6. Record live Price IDs.
7. Confirm permanent Cloudflare account ownership.
8. Create production private R2 bucket.
9. Create bucket-scoped production token.
10. Prepare final album ZIPs.
11. Validate audio formats, metadata, artwork, and filenames.
12. Upload final ZIPs.
13. Record object sizes/content types.
14. Update Sanity commerce fields (Price IDs, R2 object keys, filenames,
    content types, sizes) to point at the live/production values from steps
    6–13.
15. Publish Sanity documents.
16. Add production environment variables (see ".env.example" — live Stripe
    key, production webhook secret, production R2 credentials, production
    site URL).
17. Deploy application.
18. Create Stripe production webhook endpoint (pointed at the production
    URL's `/api/stripe/webhook`).
19. Add webhook signing secret (from step 18, into the production
    environment — distinct from every preview's, see ".env.example").
20. Run `pnpm commerce:preflight -- live` against the deployed
    production environment and resolve every blocking reason.
21. Perform one controlled real purchase.
22. Confirm payout and Stripe record.
23. Confirm webhook delivery (Stripe Dashboard → the endpoint from step 18
    → recent deliveries).
24. Confirm secure download (the actual album file, not the Phase 7A dummy
    object).
25. Refund the controlled transaction if appropriate.
26. Replace temporary/test copy (any remaining "test mode" wording, the
    Phase 7A/7D dummy-object references in this README, etc.) with launch
    copy.
27. Document support and refund procedure (where a customer with a failed
    download or a payment issue should go — likely `/contact`).
28. Set up analytics, if the owners want it — all optional, none blocking.
    Register the production hostname in Cloudflare Web Analytics; decide with
    the owners whether the Vercel plan justifies Web Analytics and Speed
    Insights; create a client-owned GA4 property and web data stream. Add the
    resulting `NEXT_PUBLIC_` values and **redeploy** (the CSP is built at
    build time), then run `pnpm analytics:diagnose` and the manual DevTools
    QA. Full steps: [Analytics](#analytics-phase-13).
29. Merge and push only after final approval.

## Current production blockers

The state as of 2026-08-06, from `pnpm launch:preflight -- production`. Every
item here is a deliberate outstanding decision, not a defect.

### Deployment (5)

| Blocker | What clears it |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` is not a valid https origin | Register the production domain and set it |
| `robots.txt` would ship `Disallow: /` | Follows automatically from the above, on a production build |
| Stripe is in test mode | Live activation — a deliberate, separate launch step |
| `STRIPE_WEBHOOK_SECRET` missing | Register the production webhook endpoint |
| Content preflight reported 62 blocking issues | See below |

Plus one warning that cannot be cleared by configuration alone: **nothing in
this codebase can prove the configured R2 bucket is the permanent production
one.** That must be confirmed by a human.

### Content (62)

Summarized; run `pnpm content:preflight -- production` for the itemized list.

- Placeholder footer copyright, no published contact email, all 3 social
  links inert.
- 5 of 6 albums unverified, with placeholder artwork, no track listing, and
  inert streaming links.
- `the-long-room`'s one playable preview is live to the public but **not
  confirmed as cleared for publication**.
- Every album's pricing and credits unconfirmed; both donation commitments
  unconfirmed.
- Both artist portraits are placeholder frames; both biographies unconfirmed.
- All 20 gallery frames are placeholders.
- All 6 press entries unconfirmed with placeholder images.
- 9 of 9 collaboration entries name a real person with an unconfirmed
  relationship.

## Manual QA matrix (Phase 10)

**None of the rows below have been performed.** This is the checklist to work
through before launch, not a record of results. Everything in Phase 10 that
*was* verified — security headers on a real server, robots.txt and sitemap.xml
in both configurations, rendered `<head>` and JSON-LD, builds with every
integration absent — is stated as such in the completion notes.

Earlier phases' matrices (Checkout, webhook, download, contact form, audio
previews) remain valid and are not repeated here.

### Public pages

| Page | Check |
| --- | --- |
| `/` | Hero, featured release, previews, press, and footer all render; one H1 |
| `/about` | Both portraits, biography, quote, press cards |
| `/albums` | Every published album card links to a resolving detail page |
| `/albums/[slug]` | Artwork, tracks, liner notes, credits, purchase panel, related |
| `/across-the-years` | Editorial note visible; every unconfirmed entry keeps its caveat |
| `/gallery` | Category tabs, grid, lightbox open/close/next/previous |
| `/press` | Cards with links are live; cards without render inert |
| `/contact` | Form, support tiles, donation disclosures, streaming chips |
| 404 | An unknown URL and an unknown album slug both render their 404 |

### Responsive widths

Check each public page at **320 px, 375 px, 760 px, 1000 px, and desktop**:
no horizontal page scroll, no overlapping text, no clipped artwork, wide
content (track lists, tables, the gallery tab strip) scrolls inside its own
container, and touch targets stay comfortably tappable.

### Accessibility

| Check | Expectation |
| --- | --- |
| Skip link | First Tab reveals "Skip to content"; activating it lands on `<main>` |
| Keyboard navigation | Every page completable by keyboard; visible focus ring throughout |
| Focus order | Follows visual order on every page |
| Mobile menu | Focus moves in, is trapped, Escape closes, focus returns to the trigger |
| Lightbox | Focus moves in and is trapped; arrows and Escape work; focus returns to the tile |
| Audio controls | Play/pause/seek reachable and labelled; disabled previews announce why |
| Forms | Every field labelled; errors announced and associated; focus moves to the summary |
| Checkout controls | Format selector and quantity stepper operable by keyboard |
| Download control | `aria-busy` while pending; failure announced via the live region |
| Screen-reader labels | Inert links announce "link not yet available"; external links announce "opens in a new tab" |
| Reduced motion | `prefers-reduced-motion: reduce` removes transitions; loading states are static |
| Colour contrast | Verify against the approved palette on all five surfaces |
| Status announcements | Loading, error, and success states reach a screen reader |

### Integrations

| Check | Expectation |
| --- | --- |
| Sanity published content | A Studio publish appears on the next reload in development |
| Sanity unavailable | Pages still render with placeholder content; no error boundary |
| Audio preview | Plays, seeks, and stops; only one clip plays at a time; stops on navigation |
| Stripe test purchase | Test card completes and returns to `/purchase/success` |
| Stripe webhook | The event verifies against the endpoint's own secret |
| R2 download | The link is generated fresh, works once, and expires |
| Contact delivery | The message arrives in the configured inbox |

### Search and sharing

| Check | Expectation |
| --- | --- |
| Metadata | Every public page has a unique title and description; the site name appears once |
| Canonicals | Each page's canonical is its own absolute https URL |
| Sitemap | `/sitemap.xml` lists 7 fixed routes + every published album, and nothing else |
| Robots | `/robots.txt` allows `/` and disallows `/studio`, `/design-system`, `/purchase`, `/api` |
| Social preview | Paste an album URL into a preview debugger — title, description, and artwork resolve |
| No image, no breakage | A page with no social image previews cleanly rather than showing a broken asset |
| Purchase success not indexed | `noindex` present; the URL never appears in a sitemap |
| Studio not indexed | `/studio` disallowed and absent from the sitemap |
| Structured data | Validate against Google's Rich Results Test; no offers, no unverified claims |
| External links | Manually open every published press, social, and streaming link |

## Owner handoff

Written for Andre and Renee, and for whoever helps them maintain the site.
**No secret value appears anywhere in this repository or this document.**

### Editing website content

All text and images live in **Sanity Studio**, at `/studio` on the site.
Sign in with the account invited to the Sanity project.

Changes are **not live until you press Publish.** The site shows published
content only; drafts are never visible to visitors. After publishing, a change
appears within about 10 minutes on the live site (immediately in local
development).

Content is organized by document type: Site settings (one document), Albums,
Artist profiles, Gallery images, Press entries, and Collaborations.

### The "verified" switch

Most documents carry a **Verification** field. This is the site's honesty
mechanism, not decoration:

- **Unverified** content still displays, but with a visible "to be confirmed"
  note, and it is excluded from search-engine structured data.
- **Verified** removes the caveat and allows the content to be published as
  fact.

**Only mark something verified once you have actually confirmed it.** This
matters most for collaboration history, album credits, donation commitments,
and pricing.

### Uploading preview audio

1. Open the album in Studio, find the track, and turn on **Preview enabled**.
2. Upload the excerpt as an MP3 (30–90 seconds — see
   [Recommended clip specification](#recommended-clip-specification)).
3. Set the preview verification to **verified** only once you have listened to
   it and are happy for the public to hear it.
4. Publish.

**Preview audio and the paid download are two completely different things:**

| | Preview | Paid download |
| --- | --- | --- |
| Where it lives | Sanity, public CDN | Cloudflare R2, private |
| Who can hear it | Anyone | Only someone who paid |
| Length | A short excerpt | The full album |
| Uploaded via | Studio | Never through Studio — see below |

**Never upload a full song as a preview.** A preview URL is public to anyone
who views the page source.

### Album pricing and Stripe IDs

Prices are set per format on each album in Studio. Alongside them are fields
holding **Stripe Price and Product IDs** and **R2 object keys**.

**Do not edit, clear, or retype those ID fields.** They connect an album to
the exact product a customer pays for and the exact file they receive.
Changing one either breaks purchasing or — worse — points a purchase at the
wrong file. If a price needs to change, that is a Stripe change first and a
Studio change second: **ask the developer.**

### Replacing album files

The downloadable album ZIP is **not** uploaded through Studio. It lives in a
private Cloudflare R2 bucket, and replacing it means uploading the new file
and updating the object key, filename, and file size together. **This requires
developer assistance** — a mismatch between the recorded size and the actual
file is rejected by the download route on purpose.

### Monitoring payments

Sign in to the **Stripe Dashboard**. The test/live toggle at the top decides
which world you are looking at — a test payment never appears in live mode and
vice versa. Payments → All payments shows every transaction. Refunds are
issued from the payment's own page.

### Monitoring contact email

Messages from the website form arrive in the inbox configured as the contact
recipient. Hitting **Reply** replies to the visitor, not to the website.
Nothing is stored anywhere else: **if the email is lost, the message is
gone.** There is no admin inbox, database, or CRM.

### Who owns what

| Account | Holds | Owner |
| --- | --- | --- |
| Sanity | All site content | Band, with the developer invited |
| Stripe | Payments, products, prices | **Band — this is the money account** |
| Cloudflare R2 | Private album files | Band, with the developer invited |
| Resend | Contact-form email delivery | Band |
| Domain registrar | The web address | **Band — never the developer** |
| Hosting | The deployed site | Band, with the developer invited |

Every one of these should be registered under an account **Andre and Renee
permanently own**, with the developer invited as a collaborator — never the
other way round. A contributor leaving must never take an account with them.

### Rotating an API key

Always in this order, never revoke first:

1. Generate a **new** key in the provider's dashboard.
2. Update the environment variable on the hosting platform.
3. Redeploy, and confirm the feature still works.
4. **Only then** revoke the old key.

Rotate immediately if a key is ever pasted into a chat, an email, a
screenshot, or a support ticket.

### When something goes wrong

| Symptom | What to do |
| --- | --- |
| A customer's download failed | The link expires in ~5 minutes; ask them to click Download again on the same page. Their purchase stays valid. |
| The customer closed the page | They need the Checkout return URL. There is no email recovery — **this is a known limitation.** Contact the developer. |
| No contact emails arriving | Check spam, then Resend → Logs. If the domain shows unverified, DNS has changed — developer. |
| The form says "not sent" | Delivery is genuinely unconfigured or down. The form is honest about this; nothing was silently lost. |
| A page shows placeholder content | Sanity is unreachable or the document is unpublished. Check Publish first. |
| An audio preview will not play | The file is missing or the preview is enabled with nothing uploaded. Run `pnpm audio:diagnose`. |
| The whole site shows an error page | Developer. |

### What always requires developer assistance

Stripe or R2 ID fields; replacing an album ZIP; going live with payments;
domain or DNS changes; rotating keys; any code, layout, or navigation change;
anything in this README's launch checklists.

## Real content still required from Andre and Renee

Grouped by when it is needed. Nothing here can be supplied by the developer —
every item is a decision or an asset only the artists have.

### Required before launch

| Item | Notes |
| --- | --- |
| Official artist-name presentation | Exact wording and punctuation for the wordmark, titles, and metadata |
| Approved biographies | Individual and partnership; final wording, not a draft |
| Approved portraits | One per artist, 4:5, print-quality |
| Album titles and slugs | The slug becomes a permanent URL — changing it later breaks links |
| Release dates or years | Per album |
| Album descriptions | Per album; used on the page and as the meta description |
| Album artwork | Per album, 4:5, plus alt text describing each image |
| Track titles and order | Per album |
| Preview excerpts + approval | Which 30–90 s of which tracks may be public |
| Full download packages | The actual album ZIP per purchasable album |
| Pricing per format | Final, confirmed prices |
| Collaborator confirmation | For **each** of the 9 entries: the exact relationship, era, and permission to name that person |
| Donation organization + wording | The named organization, the exact contribution terms, and legal sign-off on the tax statement |
| Contact recipient | The inbox that receives every form message |
| Domain ownership | Registered to the band |
| Seller / business information | The legal entity behind the sale |
| Refund policy | What a customer is entitled to |
| Support process | Where a customer with a failed download should go |

### Recommended before launch

| Item | Notes |
| --- | --- |
| Gallery images | Real photographs to replace all 20 placeholder frames |
| Photographer credits | Per image; a credit is often a licence condition |
| Album credits | Written / produced / engineered / band, per album |
| Liner notes | Per album |
| Press links | Real URLs for the 6 entries currently inert |
| Social links | Instagram, Spotify, Bandcamp — currently all inert |
| Streaming links | Per album — currently all inert |
| Site description | The one-line description used across metadata |
| Footer copyright | Currently still says "design concept with placeholder content" |

### Optional after launch

Additional gallery collections and categories; further press entries;
archival "road case" material; extra album formats beyond vinyl/CD/digital;
a social-sharing image for non-album pages; a privacy policy, terms, and
shipping/returns pages (the footer currently renders these as inert labels).

## Known issues or warnings

- **Workspace-root warning**: Next.js may emit a "Warning: Next.js inferred
  your workspace root" message during `dev`/`build` if more than one
  lockfile is present on your machine outside this project. It's
  informational and does not affect this project's build.
- The Studio route requires valid `NEXT_PUBLIC_SANITY_*` env vars to load;
  without them `/studio` fails while the rest of the site is unaffected.
- `pnpm sanity:seed` requires `npx sanity login` once per machine before it
  can authenticate, even in dry-run mode's write path (`-- --yes`).

## Manual motion QA matrix

Run through this whenever the motion system changes. It has **not** been
executed for the phase that introduced it — see the completion note at the
end of this section.

### Routes

`/` · `/about` · `/albums` · `/albums/the-long-room` · `/across-the-years` ·
`/gallery` · `/press` · `/contact`

### Widths

320px · 375px · 760px · 1000px · desktop

### 1. Navigation

- [ ] Desktop nav link hover fades colour and grows the underline from the left.
- [ ] The current section's link shows a solid underline **and** `aria-current="page"` (check in dev tools).
- [ ] Tabbing to a nav link shows the focus ring and the underline.
- [ ] Below 1000px: menu opens with a short fade, items cascade in.
- [ ] Menu closes on the ✕, on Escape, and on choosing a destination.
- [ ] Focus enters the panel on open and returns to the ≡ trigger on close.
- [ ] Tab cycles inside the open panel and never escapes it.
- [ ] Immediately after closing, Tab does **not** land inside the disappearing panel.
- [ ] Page behind the open menu does not scroll.

### 2. Home hero

- [ ] Eyebrow and headline slide up without fading (they must never look faint).
- [ ] Lede, CTAs, and stats fade up just behind them; whole sequence under ~1s.
- [ ] Hero image is painted immediately, with no fade.
- [ ] Both CTAs are clickable from the first frame.
- [ ] Scrolling drifts the hero image slightly; the caption bar stays put and is never clipped.
- [ ] No horizontal scrollbar appears at any width.

### 3. Section reveals

- [ ] Each section's heading and cards reveal as they enter the viewport.
- [ ] Scrolling back up and down again does **not** replay any reveal.
- [ ] Scrolling fast to the footer leaves nothing invisible.
- [ ] Reveal wrappers cause no layout shift (watch a long page while it loads).

### 4. Albums

- [ ] `/albums` cards stagger in on entry.
- [ ] Hovering a card lifts it ~3px and scales the artwork slightly.
- [ ] Tabbing to a card's link produces the same lift and scale.
- [ ] Price rows stay aligned across a row of cards with different description lengths.

### 5. Album detail

- [ ] Artwork, title, description, and purchase panel enter in sequence.
- [ ] Artwork column still sticks while scrolling from 1000px up.
- [ ] Switching Buy Full Album ⇄ Select Individual Tracks fades the new panel in.
- [ ] The price never animates, blurs, or is mid-transition when read.
- [ ] Selecting tracks updates count and total immediately.
- [ ] "Buy Album" / "Buy track" reach Stripe test Checkout with no added delay.
- [ ] Returning from a cancelled Checkout fades the notice in, in the right mode.

### 6. Audio

- [ ] Play starts immediately on click — no animation before sound.
- [ ] The playing row is tinted; the tint fades in and shifts no layout.
- [ ] Seek bar moves with real playback only, and never overshoots or eases.
- [ ] Nothing pulses, bounces, or animates continuously while audio plays.
- [ ] Status messages fade in without displacing the list.

### 7. Across the Years

- [ ] Archive rows stagger in.
- [ ] The teal rail fills smoothly as the list is scrolled, and never overshoots.
- [ ] The rail is decorative only — no era or name depends on it.
- [ ] Road-case frames stagger in.

### 8. Gallery

- [ ] Grid images stagger in; switching category replays the stagger.
- [ ] Hovering/focusing a tile scales the image inside a fixed frame — the tile does not resize.
- [ ] Lightbox fades in; arrows crossfade to the next photograph with its caption.
- [ ] Escape closes; ← / → move and wrap at both ends.
- [ ] Focus is trapped while open and returns to the opening tile on close.
- [ ] Arrow keys pressed right after closing do nothing.

### 9. Press / Contact / Footer

- [ ] Press cards stagger; the ↗ arrow leans on hover and on focus.
- [ ] Contact form reveals as one block; every field is usable immediately.
- [ ] Submitting shows the pending state with no animation delay.
- [ ] Success and error panels fade in; focus still moves to the result.
- [ ] Validation errors still focus the summary, and the summary links still jump to fields.
- [ ] Footer reveals once and never animates again.

### 10. Reduced motion

Enable OS/browser reduced motion, then repeat routes 1–9 and confirm:

- [ ] Hero parallax is gone; the image is completely static while scrolling.
- [ ] The archive rail is a static full-height rule.
- [ ] No reveals, staggers, entrances, or exits anywhere.
- [ ] No hover lift, card scale, arrow lean, or button press movement.
- [ ] **All content is visible immediately on every route.**
- [ ] Mobile menu opens/closes and keeps its focus trap.
- [ ] Lightbox opens/closes, and arrows and Escape work.
- [ ] Purchase UI, audio, and the contact form behave identically.

### 11. No-JavaScript

- [ ] With scripting disabled, every route renders all of its content — no blank or faded sections.

### 12. Performance

- [ ] No flash of invisible content on any route.
- [ ] No layout shift attributable to a reveal wrapper.
- [ ] No stutter while scrolling long pages (Gallery, Across the Years).
- [ ] No delayed or swallowed clicks anywhere.
- [ ] Scrolling feels native — no easing, snapping, or hijacking.
- [ ] Checkout, download, and audio start with no animation in the way.

### Status

**Not yet performed.** The motion phase was verified by `pnpm lint`,
`pnpm exec tsc --noEmit`, `pnpm build`, `pnpm test`, and the full diagnostic
and preflight suite, plus automated guards in `src/motion/__tests__/`. This
matrix is browser QA and still needs a human at a real device.

## Deferred: analytics (next phase)

No analytics, tracking script, cookie, or consent UI exists in this codebase,
and none was added in the motion phase. This is deliberate.

The next planned phase is privacy-conscious, free analytics. The current
preferred candidate is **Cloudflare Web Analytics**:

- free
- privacy-first — no cookies, no cross-site tracking, no consent banner needed
- fits the existing Cloudflare ecosystem (R2 already hosts paid audio)
- gives useful page, referrer, and Core Web Vitals visibility

Google Analytics is explicitly not the plan. Nothing about analytics should
be implemented until that phase is opened.
