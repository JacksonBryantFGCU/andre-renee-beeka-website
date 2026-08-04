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
in a new tab. There is no checkout route, no Stripe or payment integration,
and no "secure payment" copy anywhere in this prototype — album pages only
ever link out or explain that purchasing isn't available yet.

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
- No preview mode, live editing, Stripe, or contact-form delivery exists
  anywhere in this codebase — don't describe any of them as implemented.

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
- Stripe/checkout and any real payment flow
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

## Validation commands

```bash
pnpm install
pnpm lint                     # eslint
pnpm typecheck                # tsc --noEmit
pnpm build                    # production build (public UI + /studio)
pnpm sanity:schema:extract    # regenerate schema.json
pnpm sanity:typegen           # regenerate sanity.types.ts
pnpm sanity:seed              # dry run only by default — see Seed workflow
```

## Known issues or warnings

- **Workspace-root warning**: Next.js may emit a "Warning: Next.js inferred
  your workspace root" message during `dev`/`build` if more than one
  lockfile is present on your machine outside this project. It's
  informational and does not affect this project's build.
- The Studio route requires valid `NEXT_PUBLIC_SANITY_*` env vars to load;
  without them `/studio` fails while the rest of the site is unaffected.
- `pnpm sanity:seed` requires `npx sanity login` once per machine before it
  can authenticate, even in dry-run mode's write path (`-- --yes`).
