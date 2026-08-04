import { type SchemaTypeDefinition } from 'sanity'

import { verification } from './objects/verification'
import { seo } from './objects/seo'
import { socialLink } from './objects/socialLink'
import { streamingLink } from './objects/streamingLink'
import { albumFormat } from './objects/albumFormat'
import { track } from './objects/track'
import { albumCredits } from './objects/albumCredits'
import { purchaseLink } from './objects/purchaseLink'
import { donationCommitment } from './objects/donationCommitment'

import { siteSettings } from './documents/siteSettings'
import { artistProfile } from './documents/artistProfile'
import { album } from './documents/album'
import { collaboration } from './documents/collaboration'
import { galleryImage } from './documents/galleryImage'
import { pressEntry } from './documents/pressEntry'

export const schema: { types: SchemaTypeDefinition[] } = {
  types: [
    // Reusable objects
    verification,
    seo,
    socialLink,
    streamingLink,
    albumFormat,
    track,
    albumCredits,
    purchaseLink,
    donationCommitment,

    // Documents
    siteSettings,
    artistProfile,
    album,
    collaboration,
    galleryImage,
    pressEntry,
  ],
}
