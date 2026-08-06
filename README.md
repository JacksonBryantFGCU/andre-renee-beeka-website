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
- No auth, no payments, no email delivery, no analytics — all deliberately
  out of scope for this phase

## Public routes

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

Tracks carry `hasPreview: boolean` and `previewUrl: string | null` in
`src/data/albums.ts`. Every `previewUrl` currently ships `null`, so the
player renders those tracks as unavailable rather than faking playback.

To enable a 90-second preview for a track:

1. Drop the audio file into `public/audio/previews/`.
2. Set that track's `previewUrl` to the matching path, e.g.
   `"/audio/previews/the-long-room.mp3"`.

No other change is needed — `src/components/media/AudioPlayer.tsx` and
`useAudioPreview.ts` pick up the URL automatically.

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

**The contact form does not send anything.**
`src/components/contact/ContactForm.tsx` validates locally (name, email
shape, message, consent) and moves focus to an error summary on invalid
submit. On a valid submit it does **not** make a network request, does not
simulate a delay, and does not claim a message was sent — it shows a plain,
`aria-live` "Nothing was sent" notice explaining that the form isn't
connected. There is no API route, mail provider, or spam check behind it.

### Gallery / lightbox behavior

`GalleryBrowser` holds collection and open-image state; `GalleryLightbox` is
a dependency-free modal: focus moves in and is trapped on open, `Escape`
closes it, arrow keys move between photographs and wrap at both ends, the
image counter is in an `aria-live` region, and focus returns to the
thumbnail that opened the viewer on close. Body scroll is locked while it's
open.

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
- No preview mode, live editing, working Stripe Checkout, or contact-form
  delivery exists anywhere in this codebase — don't describe any of them as
  implemented. The digital-commerce foundation (server-only config, Sanity
  fields, readiness resolver, diagnostics) exists but deliberately stops
  short of a working purchase — see
  [Digital commerce architecture](#digital-commerce-architecture).

## Sanity CMS architecture

This project has a Sanity Studio embedded at **`/studio`** (see
`src/app/studio/[[...tool]]/page.tsx`), backed by a schema, a typed
data-access layer, and a normalization layer that converts Sanity content
into the same contracts the UI already uses from `src/data/types.ts`.

**Public pages do not read from Sanity yet.** This phase builds the CMS and
data layer only; a later wiring phase will swap each page's placeholder-data
import for the matching function in `src/content/`, with no UI changes
required. Stripe/checkout, contact-form email delivery, authentication, and
draft/live preview are all deliberately out of scope and remain deferred.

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
| `galleryImage` | A single photo with category, aspect ratio, and treatment. |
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
- **Add gallery images and credits**: Studio → Gallery → Create. `altText`
  is required; `photographer`/`credit` are optional but should be filled in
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

## Current integration status

- The public UI (all routes above) is complete and reads exclusively from
  `src/data/*.ts`.
- The Sanity foundation — schema, Studio, typed query layer
  (`src/content/`), normalizers, and seed script — exists and builds
  successfully, but **is not yet wired into any public page**.
- Wiring is a page-by-page, later phase: swap each page's `@/data` import
  for the matching `@/content` function. No UI or component changes are
  expected to be required.

## Real content and assets still required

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
- Email delivery of any kind, including resend-download emails
- Durable webhook event-id deduplication (requires a persistent store)
- Contact-form email delivery or storage
- Authentication
- Analytics, newsletter signup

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
- **No durable order/entitlement record.** A paid test Checkout Session
  authorizes a download for as long as that Session and its underlying
  Sanity commerce configuration remain valid — there is no independent,
  permanent "this customer bought this album" record anywhere. See "V1
  Session-based entitlement model" above; this is an explicit, documented
  scope boundary, not an oversight.
- **No webhook event-id deduplication.** Safe by design (the webhook makes
  no mutation), but not the same guarantee a persistent-store-backed
  deduplication table would give a future phase with real fulfillment side
  effects.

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
pnpm commerce:r2-download-test -- --album the-long-room --format digital  # R2 presigned-download proof
pnpm test                     # focused Checkout/webhook/fulfillment tests (vitest)
```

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

## Known issues or warnings

- **Workspace-root warning**: Next.js may emit a "Warning: Next.js inferred
  your workspace root" message during `dev`/`build` if more than one
  lockfile is present on your machine outside this project. It's
  informational and does not affect this project's build.
- The Studio route requires valid `NEXT_PUBLIC_SANITY_*` env vars to load;
  without them `/studio` fails while the rest of the site is unaffected.
- `pnpm sanity:seed` requires `npx sanity login` once per machine before it
  can authenticate, even in dry-run mode's write path (`-- --yes`).
