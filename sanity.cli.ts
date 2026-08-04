/**
* This configuration file lets you run `$ sanity [command]` in this folder
* Go to https://www.sanity.io/docs/cli to learn more.
**/
import { defineCliConfig } from 'sanity/cli'

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET

export default defineCliConfig({
  api: { projectId, dataset },
  typegen: {
    enabled: true,
    path: './src/**/*.{ts,tsx}',
    schema: 'schema.json',
    generates: './sanity.types.ts',
    // Left off: overloading client.fetch() requires @sanity/client as a
    // direct (not transitive) dependency for the generated module
    // augmentation to resolve. We import the *_QUERY_RESULT types
    // explicitly instead (see src/sanity/types.ts).
    overloadClientMethods: false,
  },
})
