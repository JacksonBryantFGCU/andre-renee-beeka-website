import type { StructureResolver } from 'sanity/structure'
import { PAGE_TYPES } from './schemaTypes/pages'

/**
 * Document types with a fixed, singleton document ID. Excluded from the
 * generic document-type list below so Studio cannot create duplicates.
 */
export const SINGLETON_TYPES = new Set(['siteSettings', ...PAGE_TYPES.map((t) => t.name)])

// https://www.sanity.io/docs/structure-builder-cheat-sheet
export const structure: StructureResolver = (S) =>
  S.list()
    .title('Content')
    .items([
      // Every page's own text and photos — one fixed document per page.
      S.listItem()
        .title('Pages')
        .child(
          S.list()
            .title('Pages')
            .items(
              PAGE_TYPES.map((type) =>
                S.listItem()
                  .title(type.title ?? type.name)
                  .id(type.name)
                  .child(S.document().schemaType(type.name).documentId(type.name).title(type.title ?? type.name)),
              ),
            ),
        ),

      S.listItem()
        .title('Site Settings')
        .child(
          S.document()
            .schemaType('siteSettings')
            .documentId('siteSettings')
            .title('Site Settings'),
        ),

      S.divider(),

      S.listItem()
        .title('Albums')
        .child(
          S.list()
            .title('Albums')
            .items([
              S.listItem()
                .title('Featured')
                .child(
                  S.documentTypeList('album')
                    .title('Featured Albums')
                    .filter('_type == "album" && featured == true')
                    .defaultOrdering([{ field: 'releaseDate', direction: 'desc' }]),
                ),
              S.listItem()
                .title('Available')
                .child(
                  S.documentTypeList('album')
                    .title('Available Albums')
                    .filter('_type == "album" && availability == "available"')
                    .defaultOrdering([{ field: 'releaseDate', direction: 'desc' }]),
                ),
              S.listItem()
                .title('Sold Out')
                .child(
                  S.documentTypeList('album')
                    .title('Sold Out Albums')
                    .filter('_type == "album" && availability == "soldOut"')
                    .defaultOrdering([{ field: 'releaseDate', direction: 'desc' }]),
                ),
              S.listItem()
                .title('Coming Soon')
                .child(
                  S.documentTypeList('album')
                    .title('Coming Soon Albums')
                    .filter('_type == "album" && availability == "comingSoon"')
                    .defaultOrdering([{ field: 'releaseDate', direction: 'desc' }]),
                ),
              S.divider(),
              S.listItem()
                .title('All Albums')
                .child(
                  S.documentTypeList('album')
                    .title('All Albums')
                    .defaultOrdering([{ field: 'releaseDate', direction: 'desc' }]),
                ),
            ]),
        ),

      S.listItem()
        .title('Gallery')
        .child(
          S.documentTypeList('galleryImage')
            .title('Gallery')
            .defaultOrdering([{ field: 'displayOrder', direction: 'asc' }]),
        ),

      // The musicians on the Artists page. The type keeps its original name,
      // `collaboration`, so existing entries carry over.
      S.listItem()
        .title('Artists')
        .child(
          S.documentTypeList('collaboration')
            .title('Artists')
            .defaultOrdering([{ field: 'displayOrder', direction: 'asc' }]),
        ),

      S.listItem()
        .title('Press & Stories')
        .child(
          S.list()
            .title('Press & Stories')
            .items([
              S.listItem()
                .title('Newest')
                .child(
                  S.documentTypeList('pressEntry')
                    .title('Newest')
                    .defaultOrdering([{ field: 'publishedAt', direction: 'desc' }]),
                ),
              S.listItem()
                .title('By Type')
                .child(
                  S.documentTypeList('pressEntry')
                    .title('By Type')
                    .defaultOrdering([{ field: 'entryType', direction: 'asc' }]),
                ),
              S.listItem()
                .title('Featured')
                .child(
                  S.documentTypeList('pressEntry')
                    .title('Featured')
                    .filter('_type == "pressEntry" && featured == true')
                    .defaultOrdering([{ field: 'publishedAt', direction: 'desc' }]),
                ),
            ]),
        ),

      S.divider(),

      // `artistProfile` (Andre and Renee's own biographies) is left out: no
      // page shows it any more. Its documents are kept in the dataset.
      // Any future document type not explicitly placed above still appears
      // here, minus the singletons already listed.
      ...S.documentTypeListItems().filter(
        (listItem) =>
          !SINGLETON_TYPES.has(listItem.getId() as string) &&
          ![
            'artistProfile',
            'album',
            'collaboration',
            'galleryImage',
            'pressEntry',
          ].includes(listItem.getId() as string),
      ),
    ])
