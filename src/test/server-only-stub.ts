// Test-only stand-in for the `server-only` package. The real package throws
// unconditionally outside Next's webpack pipeline (see the architecture note
// in `src/commerce/r2-client.ts`), which vitest is. Aliased in
// `vitest.config.ts` so guarded commerce modules stay importable in tests.
export {};
