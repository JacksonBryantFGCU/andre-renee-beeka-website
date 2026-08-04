/**
 * Development seed script.
 *
 * Transforms the existing placeholder data (`src/data/`) into Sanity
 * `createOrReplace` mutations, so Studio has representative prototype
 * content to work from instead of an empty dataset.
 *
 * Run with:
 *
 *   pnpm sanity:seed              (dry run — prints what would be written)
 *   pnpm sanity:seed -- --yes     (writes to the configured dataset)
 *
 * This uses `sanity exec ... --with-user-token`, which authenticates with
 * your own CLI login (`sanity login`) — no separate write token is needed
 * and none should be committed to the repo.
 *
 * Every seeded document uses a deterministic `seed.*` document ID so seeded
 * content is easy to identify, safe to re-run (createOrReplace), and never
 * collides with editorially created documents (which get Studio-assigned
 * random IDs). `siteSettings` is the one exception, since it is a fixed-ID
 * singleton — seeding it will populate that singleton directly.
 *
 * Every seeded document is explicitly marked `verification.status:
 * "unverified"` regardless of what the placeholder source implied, because
 * none of this copy has been confirmed by the artists.
 */
import { getCliClient } from "sanity/cli";

import { albums } from "../src/data/albums";
import { artists, quotes } from "../src/data/artists";
import { collaborations } from "../src/data/collaborations";
import { donationCommitments } from "../src/data/donations";
import { galleryCollections } from "../src/data/gallery";
import { pressItems } from "../src/data/press";
import { siteSettings, socialLinks, streamingLinks } from "../src/data/site";

const DRY_RUN = !process.argv.includes("--yes");

const SEED_NOTE = "Imported from placeholder data by scripts/seed.ts. Requires artist confirmation.";

const unverified = () => ({ status: "unverified" as const, note: SEED_NOTE });

type SanityDoc = Record<string, unknown> & { _id: string; _type: string };

function seedId(type: string, slug: string) {
  return `seed.${type}.${slug}`;
}

function buildDocuments(): SanityDoc[] {
  const docs: SanityDoc[] = [];

  // Site settings (fixed-ID singleton).
  docs.push({
    _id: "siteSettings",
    _type: "siteSettings",
    siteTitle: siteSettings.name,
    siteDescription: siteSettings.description,
    artistName: siteSettings.name,
    footerStatement: siteSettings.legalNotice,
    copyrightText: siteSettings.copyright,
    socialLinks: socialLinks.map((link, i) => ({
      _type: "socialLink",
      _key: `social-${i}`,
      platform: "other",
      label: link.label,
      url: link.href ?? undefined,
      displayOrder: i,
    })),
    streamingLinks: streamingLinks.map((link, i) => ({
      _type: "streamingLink",
      _key: `streaming-${i}`,
      platform: "other",
      label: link.label,
      url: link.href ?? undefined,
      displayOrder: i,
    })),
  });

  // Artists.
  artists.forEach((artist, i) => {
    const quote = quotes[i];
    docs.push({
      _id: seedId("artistProfile", artist.id),
      _type: "artistProfile",
      name: artist.name,
      slug: { _type: "slug", current: artist.id },
      profileType: artist.id === "andre" ? "andre" : artist.id === "renee" ? "renee" : "duo",
      role: artist.role,
      shortBiography: artist.biography[0] ?? "",
      fullBiography: artist.biography,
      featuredQuote: quote
        ? { text: quote.text, attribution: quote.attribution, verification: unverified() }
        : undefined,
      displayOrder: i,
      verification: unverified(),
    });
  });

  // Albums.
  albums.forEach((album) => {
    const donation = donationCommitments.find((d) => d.id === album.donationCommitmentId);

    docs.push({
      _id: seedId("album", album.slug),
      _type: "album",
      title: album.title,
      slug: { _type: "slug", current: album.slug },
      releaseYear: album.year,
      shortDescription: album.description,
      fullDescription: album.description,
      availability: album.availability,
      featured: album === albums[0],
      formats: album.formats.map((f, fi) => ({
        _type: "albumFormat",
        _key: `format-${fi}`,
        id: f.id,
        label: f.label,
        formatType: f.id,
        price: f.price,
        currency: "USD",
        physical: f.id !== "digital",
        enabled: true,
        displayOrder: fi,
        verification: unverified(),
      })),
      tracks: album.tracks.map((t, ti) => ({
        _type: "track",
        _key: `track-${ti}`,
        id: t.id,
        trackNumber: Number(t.number),
        title: t.title,
        duration: t.duration,
        previewEnabled: t.hasPreview,
        previewExternalUrl: t.previewUrl ?? undefined,
        verification: unverified(),
      })),
      credits: [
        { _type: "albumCredits", _key: "written", role: "Written by", names: [album.credits.writtenBy], displayOrder: 0, verification: unverified() },
        { _type: "albumCredits", _key: "produced", role: "Produced by", names: [album.credits.producedBy], displayOrder: 1, verification: unverified() },
        { _type: "albumCredits", _key: "engineered", role: "Engineered by", names: [album.credits.engineeredBy], displayOrder: 2, verification: unverified() },
        { _type: "albumCredits", _key: "band", role: "Band", names: [album.credits.band], displayOrder: 3, verification: unverified() },
      ],
      linerNotes: album.linerNotes,
      purchase: [
        {
          _type: "purchaseLink",
          _key: "purchase-0",
          kind: album.purchase.kind,
          url: album.purchase.href,
          note: album.purchase.note,
          enabled: true,
          verification: unverified(),
        },
      ],
      streamingLinks: album.streaming.map((s, si) => ({
        _type: "streamingLink",
        _key: `stream-${si}`,
        platform: "other",
        label: s.label,
        url: s.href ?? undefined,
        displayOrder: si,
      })),
      donationCommitment: donation
        ? {
            enabled: true,
            contributionType: donation.contribution.includes("%") ? "percentage" : "fixedAmount",
            organizationName: donation.organization,
            disclosure: donation.contribution,
            retailPurchaseDisclaimer: donation.taxStatement,
            verification: unverified(),
          }
        : { enabled: false },
      verification: unverified(),
    });
  });

  // Collaborations.
  collaborations.forEach((collab, i) => {
    docs.push({
      _id: seedId("collaboration", collab.id),
      _type: "collaboration",
      name: collab.name,
      slug: { _type: "slug", current: collab.id },
      eraLabel: collab.era,
      relationshipType: "unconfirmed",
      relationshipDescription: `${collab.relationship} (unconfirmed placeholder relationship).`,
      displayOrder: i,
      featured: i < 4,
      verification: unverified(),
    });
  });

  // Gallery images.
  galleryCollections.forEach((collection) => {
    collection.images.forEach((image, i) => {
      if (image.media.kind !== "placeholder") return;
      docs.push({
        _id: seedId("galleryImage", image.id),
        _type: "galleryImage",
        title: image.media.label,
        slug: { _type: "slug", current: image.id },
        altText: image.media.label,
        caption: image.media.caption,
        credit: image.media.credit,
        category: collection.id,
        aspectRatio: image.media.ratio.replace("/", ":"),
        treatment: {
          neutral: "natural",
          bw: "blackAndWhite",
          blue: "blue",
          stage: "coolStageLight",
          archive: "archival",
        }[image.media.treatment],
        featured: i === 0,
        displayOrder: i,
        verification: unverified(),
      });
    });
  });

  // Press & stories.
  pressItems.forEach((item, i) => {
    docs.push({
      _id: seedId("pressEntry", item.slug),
      _type: "pressEntry",
      title: item.title,
      slug: { _type: "slug", current: item.slug },
      entryType: { "Session notes": "story", Interview: "interview", Review: "review", News: "news", Press: "press" }[item.category],
      excerpt: item.excerpt,
      publicationName: item.external ? item.source : undefined,
      authorName: !item.external ? item.source.replace(/^By\s+/, "") : undefined,
      externalUrl: item.external ? item.href : undefined,
      featured: i < 3,
      verification: unverified(),
    });
  });

  return docs;
}

async function main() {
  const documents = buildDocuments();

  if (DRY_RUN) {
    console.log(`[dry run] Would seed ${documents.length} documents:`);
    for (const doc of documents) console.log(`  ${doc._type.padEnd(14)} ${doc._id}`);
    console.log("\nRe-run with `pnpm sanity:seed -- --yes` to write these to the configured dataset.");
    return;
  }

  const client = getCliClient({ apiVersion: "2026-08-04" });
  console.log(`Seeding ${documents.length} documents to dataset "${client.config().dataset}"...`);

  const transaction = client.transaction();
  for (const doc of documents) {
    transaction.createOrReplace(doc as never);
  }
  await transaction.commit();

  console.log("Done.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
