'use client'

import {visionTool} from '@sanity/vision'
import {defineConfig, type DocumentActionsResolver, type NewDocumentOptionsResolver} from 'sanity'
import {presentationTool} from 'sanity/presentation'
import {structureTool} from 'sanity/structure'

// Go to https://www.sanity.io/docs/api-versioning to learn how API versioning works
import {apiVersion, dataset, projectId} from './src/sanity/env'
import {resolve} from './src/sanity/presentation/resolve'
import {schema} from './src/sanity/schemaTypes'
import {SINGLETON_TYPES, structure} from './src/sanity/structure'

// Document types with a fixed singleton document ID — Site Settings and every
// page in the "Pages" folder (see src/sanity/structure.ts).
const SINGLETON_ACTIONS = new Set(['publish', 'discardChanges', 'restore'])

// Singletons can't be duplicated or deleted, and don't appear in the global
// "create new document" menu — Studio structure is the only way to reach them.
const actions: DocumentActionsResolver = (input, context) =>
  SINGLETON_TYPES.has(context.schemaType)
    ? input.filter(({action}) => action && SINGLETON_ACTIONS.has(action))
    : input

const newDocumentOptions: NewDocumentOptionsResolver = (input) =>
  input.filter((item) => !SINGLETON_TYPES.has(item.templateId))

/**
 * Two workspaces, switchable from the menu at the top-left of Studio:
 *
 * - **Website** (`/studio/site`) — the real content. Includes the
 *   Presentation tool ("click-to-edit"), which shows the live site beside the
 *   editor with unpublished changes.
 * - **Practice** (`/studio/practice`) — the same forms on a separate
 *   `tutorial` dataset (public on this plan — keep only sample content in it).
 *   Nothing here ever reaches the website, so it is safe for learning and for
 *   recording tutorials. Set
 *   SANITY_STUDIO_PRACTICE_DATASET to use a different dataset name.
 */
const practiceDataset = process.env.SANITY_STUDIO_PRACTICE_DATASET || 'tutorial'

export default defineConfig([
  {
    name: 'site',
    title: 'Website',
    subtitle: 'Real content — changes go live when published',
    basePath: '/studio/site',
    projectId,
    dataset,
    schema,
    plugins: [
      structureTool({structure, title: 'Content'}),
      presentationTool({
        title: 'Click to edit',
        resolve,
        previewUrl: {
          initial: '/',
          previewMode: {enable: '/api/draft-mode/enable'},
        },
      }),
      // Vision is for querying with GROQ from inside the Studio
      // https://www.sanity.io/docs/the-vision-plugin
      visionTool({defaultApiVersion: apiVersion}),
    ],
    document: {actions, newDocumentOptions},
  },
  {
    name: 'practice',
    title: 'Practice',
    subtitle: 'Safe sandbox — never shown on the website',
    basePath: '/studio/practice',
    projectId,
    dataset: practiceDataset,
    schema,
    plugins: [structureTool({structure, title: 'Content'})],
    document: {actions, newDocumentOptions},
  },
])
