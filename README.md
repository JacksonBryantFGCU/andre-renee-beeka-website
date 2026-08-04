This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

---

## Sanity CMS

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
environment variable.

If these variables are absent, the Studio route will fail to load (expected
— it needs a live project to edit), but the rest of the app is unaffected
since no page reads from Sanity yet. Once page-wiring lands, the content
layer in `src/content/` is built to fall back to placeholder data whenever
Sanity is unconfigured — see "Fallback to placeholder content" below.

### Schema inventory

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

### The verification model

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
  or a **preview external URL** — small clips only (see the audio/video
  guidance in the Sanity best-practices skill; don't upload full songs or
  video as Sanity file assets).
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

### Type generation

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

### Seeding development content

`scripts/seed.ts` transforms the existing placeholder data into
`createOrReplace` mutations, so Studio has representative prototype content
instead of an empty dataset.

```bash
npx sanity login              # once, to authenticate the CLI
pnpm sanity:seed              # dry run — prints what would be written
pnpm sanity:seed -- --yes     # writes to the configured dataset
```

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
- Draft-mode preview, Visual Editing, and the Presentation tool are not
  implemented — only published content is ever queried.
