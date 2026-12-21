# React Rhino — Agent Guide

Minimal, always-on coding context for AI agents working in `react-rhino`.

## Library Soul & Non-Goals
- **Zero runtime dependencies**: React (`^18.0.0 || ^19.0.0`) is the only peer dependency.
- **Featherweight**: Keep the bundle ~1–1.2 KB minzipped (~1.67 KB gzipped unminified; see `npm run test:pkg` for the exact measured shipped size).
- **Close to native React**: Parity with `useState` / `useSyncExternalStore` semantics and ergonomics.
- **No core bloat**: Do not add middleware, plugins, reducers, devtools bridges, or derived-selector engines to core.

## File Map
- `src/index.tsx` — Package entry point; exports `createRhinoStore` (named & default) and public types.
- `src/lib/Store.ts` — Key-scoped subscription store (`getState`, `getInitialState`, `setState`, `subscribe`) with optional persistence hydration/writes.
- `src/lib/persistence.ts` — Opt-in synchronous persistence helpers (`getDefaultStorage`, `normalizePersistConfig`, `readPersistedValue`, `writePersistedValue`) and persistence types (`RhinoStorage`, `PersistConfig`, `PersistEntry`, `PersistKeyOptions`).
- `src/lib/RhinoProvider.tsx` — `createRhinoProvider`, `RhinoProviderProps`, and `useRhinoContext`.
- `src/lib/createRhinoStore.tsx` — `createRhinoStore` factory and hook definitions (`useRhinoValue`, `useSetRhinoState`, `useRhinoState`).
- `src/lib/types.ts` — Public `RhinoStore<TStore>` and `CreateRhinoStoreOptions<TStore>` interfaces with JSDoc.
- `src/__tests__/` — Vitest + React Testing Library test suite (`*.test.{ts,tsx}`).
- `scripts/smoke-test-pkg.mjs` — Dist/export smoke test (ESM/CJS imports, declarations, NodeNext types, bundle sizes).
- `tsup.config.ts` — Dual ESM/CJS build config (`ES2020`, `minify: false` for readable `node_modules`) with `.d.ts`/`.d.cts` and sourcemaps.
- `vitest.config.ts` — Vitest config (`jsdom` environment).
- `example/` — Standalone Vite + React demo app.
- `docs/` — LLM-friendly docs (`llms.txt`, `llms-full.txt`).

## Commands
```bash
npm run build                        # tsup dual ESM/CJS build into dist/
npm run lint                         # ESLint across repository
npm run lint:fix                     # ESLint with --fix
npm test                             # Vitest single run (src/__tests__/**/*.test.{ts,tsx})
npm run test:watch                   # Vitest watch mode
npm run test:types                   # Type-check src/__tests__/types.test-d.ts (@ts-expect-error enforced)
npm run test:pkg                     # Run dist/export smoke test & report bundle sizes
npm pack --dry-run                   # Inspect exact tarball contents before publishing
cd example && npm run build && npm run lint  # Verify example app
```

## Conventions
- **Imports**: Use clean extensionless relative imports inside `src/` (no `.js` extensions).
- **Build output**: `tsup` produces `dist/index.js`, `dist/index.cjs`, `dist/index.d.ts`, `dist/index.d.cts` plus sourcemaps.
- **React 18 & 19 support**: Use `useRef<Store<TStore> | null>(null)` so React 19 types pass cleanly.
- **Public types**: Export `RhinoStore`, `RhinoProviderProps`, `CreateRhinoStoreOptions`, `PersistConfig`, `PersistEntry`, `PersistKeyOptions`, and `RhinoStorage` from `src/index.tsx`.
- **DevTools clarity**: Set `Provider.displayName = 'RhinoProvider'`.
- **Memory safety**: Delete the listener `Set` from the `Map` in `Store.ts` when the last listener for a key unsubscribes.
- **Validation**: Use a strict plain-object check via `Object.getPrototypeOf` in `createRhinoStore` (rejects class instances, `Date`, `Map`, `Set`, arrays, primitives).
- **Packaging**: Use `"files"` allowlist in `package.json` (no `.npmignore`) and keep `"sideEffects": false`.
- **Formatting (Prettier)**: Single quotes (`singleQuote: true`, `jsxSingleQuote: true`), trailing commas (`trailingComma: "all"`), 2 spaces, `printWidth: 100`, `semi: true`, `arrowParens: "always"`, LF line endings (`endOfLine: "lf"`).
- **Linting**: ESLint 9 migration is intentionally deferred to a separate PR; keep existing ESLint 7 / Airbnb config working.

## Pull Request Checklist
Before opening a PR to `master`, the agent authoring the PR is responsible for:
- **Package version (`package.json` & `package-lock.json`)**: For user-facing/releasable changes, bump `version` per SemVer (`patch`, `minor`, or `major`) in `package.json` and `package-lock.json`. Pure doc, test, or DX changes do **not** require a version bump.
- **Changelog (`CHANGELOG.md`)**: When bumping the version, add user-facing entries directly under `## [X.Y.Z] - YYYY-MM-DD` (matching `package.json`) using [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) categories (`Added`, `Changed`, `Fixed`, `Docs`, `Packaging`, etc.). Skip `CHANGELOG.md` for non-user-facing PRs that don't bump the version.
- **Sync docs**: Keep `README.md`, `docs/llms.txt`, and `docs/llms-full.txt` accurate whenever behavior, exports, peer deps, or bundle size change:
  - Supported React peer dependency versions (`^18.0.0 || ^19.0.0`)
  - Exported API & TypeScript types (`RhinoStore`, `RhinoProviderProps`, `CreateRhinoStoreOptions`, `PersistConfig`, `PersistEntry`, `PersistKeyOptions`, `RhinoStorage`)
  - Next.js App Router `'use client'` guidance
  - Full GitHub URLs (not relative links) for repo-only files such as `MIGRATION_V3.md` and `README-v2.md`
  - Exact measured gzipped bundle size reported by `npm run test:pkg` (plus minzipped consumer size if changed)

## Hard Rules
- **Zero runtime dependencies**: Never add entries to `dependencies` in `package.json`.
- **No unapproved git or publish actions**: Never run `git commit`, `git tag`, `git push`, open PRs, or run `npm publish` without explicit user confirmation.
