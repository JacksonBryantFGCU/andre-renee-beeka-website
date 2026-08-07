/**
 * Pure validation helpers specific to individual-track commerce.
 *
 * Shape only — nothing here makes a network call or confirms that a Stripe
 * Price or an R2 object exists. The album-format helpers in `./validation.ts`
 * are reused wherever the rule is genuinely the same (object-key shape,
 * filename charset, Stripe ID shape, currency); this module adds only what is
 * track-specific, above all the deliberately narrow paid-audio policy.
 */
import type { PaidTrackAudioType } from "./track-types";

/**
 * The V1 paid single-track policy: exactly one audio file per purchasable
 * track, in one of two formats.
 *
 * FLAC is the lossless default. MP3 is allowed because a 320 kbps single is a
 * legitimate product and a much smaller download. ZIP is absent on purpose —
 * a track purchase delivers the audio file itself, so there is no per-track
 * package to build, no artwork or liner-note copies to keep in sync, and no
 * runtime archive generation. Artwork, notes, credits, and both audio
 * editions belong in the full-album ZIP, and only there.
 *
 * WAV is also absent: `./validation.ts` still allows it for a full-album
 * download, but an uncompressed single is a large file with no advantage over
 * FLAC for this catalogue.
 */
export const SUPPORTED_PAID_TRACK_AUDIO_TYPES: Readonly<Record<PaidTrackAudioType, string>> = {
  "audio/flac": ".flac",
  "audio/mpeg": ".mp3",
};

export function isSupportedPaidTrackAudioType(
  value: string | null | undefined,
): value is PaidTrackAudioType {
  return typeof value === "string" && value.toLowerCase() in SUPPORTED_PAID_TRACK_AUDIO_TYPES;
}

/** Whether `filename`'s extension is the one this paid audio type must use. */
export function isExpectedTrackExtension(filename: string, contentType: string): boolean {
  const lowerType = contentType.toLowerCase();
  if (!isSupportedPaidTrackAudioType(lowerType)) return false;
  return filename.toLowerCase().endsWith(SUPPORTED_PAID_TRACK_AUDIO_TYPES[lowerType]);
}

/**
 * A track's stable identity: lowercase, slug-like, and independent of the
 * track's position in the album array, its title, and its preview. Matches
 * the pattern the Sanity `track.id` field enforces.
 *
 * Reordering an album, retitling a track, or replacing a preview clip must
 * never change this value — that is the entire point of it.
 */
const TRACK_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;

export function isValidTrackId(value: string | null | undefined): value is string {
  return typeof value === "string" && TRACK_ID_PATTERN.test(value);
}

/** Same slug shape the album routes and the Checkout request validator use. */
const ALBUM_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,118}[a-z0-9])?$/;

export function isValidAlbumSlugShape(value: string | null | undefined): value is string {
  return typeof value === "string" && ALBUM_SLUG_PATTERN.test(value);
}

/**
 * How many tracks one selection may contain.
 *
 * Chosen from the catalogue rather than arbitrarily: the largest album in the
 * content set has 11 tracks, so 25 comfortably covers "every track on any
 * plausible release" while keeping a future multi-line Checkout Session well
 * inside Stripe's own limits and bounding the work a single request can ask
 * the server to do. A customer wanting more than this wants the album.
 */
export const MAX_TRACK_SELECTION = 25;

/**
 * A generous ceiling on one track's audio object, used only to reject an
 * implausible size as a probable misconfiguration (e.g. a key pointing at the
 * album ZIP instead of the track). A long lossless track can be a few hundred
 * MB; 1 GiB is a backstop, not an expectation.
 */
export const MAX_REASONABLE_TRACK_OBJECT_BYTES = 1024 * 1024 * 1024;

/**
 * The private prefix a track's paid audio object must live under, derived
 * from a trusted album slug — never from a request value, and never
 * hardcoded to one album.
 *
 * This is structural containment, not decoration: it keeps a track purchase
 * from reaching anything outside its own album's track folder, the
 * full-album ZIP included (that lives beside `tracks/`, not inside it).
 * Lives here rather than beside the authorizer so CLI diagnostics can check
 * the same rule without importing a `server-only` module.
 */
export function expectedTrackObjectPrefix(albumSlug: string): string {
  return `albums/${albumSlug}/tracks/`;
}

export function isValidTrackFileSize(value: number | null | undefined): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value > 0 &&
    value <= MAX_REASONABLE_TRACK_OBJECT_BYTES
  );
}
