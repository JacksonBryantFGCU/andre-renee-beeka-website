/**
 * Re-exports the TypeGen output (`sanity.types.ts`, generated at the project
 * root by `pnpm sanity:typegen`) through a stable `@/sanity/types` import
 * path, so application code never needs a relative path to the root file.
 */
export * from "../../sanity.types";
