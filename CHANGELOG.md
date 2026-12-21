# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [3.2.0] - 2026-12-21
### Added
- **Opt-in Synchronous Persistence**: Added optional second parameter `options?: CreateRhinoStoreOptions<TStore>` to `createRhinoStore(initialState, options)` supporting selective per-key persistence (`true` shorthand or `PersistKeyOptions<T>` with `key`, `serialize`, `deserialize`, `validate`, `normalize`, and `shouldPersist`) and custom `RhinoStorage` adapters (`{ getItem, setItem }`; satisfied by `window.localStorage` default and `window.sessionStorage`). Omitted keys remain strictly in memory with zero storage access when persistence is not configured.
- **SSR Hydration Safety**: Added `Store.getInitialState(key)` and passed it as `useSyncExternalStore`'s `getServerSnapshot` so SSR renders `initialState` with zero hydration mismatch warnings, then syncs to persisted client values. SPAs render hydrated values immediately on render #1 with no flash.
- **Exported Types**: Re-exported `CreateRhinoStoreOptions` (from `src/lib/types.ts`), `PersistConfig`, `PersistEntry`, `PersistKeyOptions`, and `RhinoStorage` from the package entry point.

### Docs
- Expanded `README.md` with full API tables, lifecycle order, `sessionStorage` and custom `RhinoStorage` examples, custom codec example, and guarantees/edge cases.
- Synced `docs/llms.txt`, `docs/llms-full.txt`, and `AGENTS.md` with `RhinoStorage`, updated types, and measured bundle size.

## [3.1.0] - 2026-12-21
### Added
- **Exported TypeScript Types**: Exported `RhinoStore` and `RhinoProviderProps` from the package entry point.
- **Provider Display Name**: Set `displayName = 'RhinoProvider'` on the generated `RhinoProvider` component for clearer React DevTools output.
- **Automated Testing**: Added a Vitest + React Testing Library test suite (`npm test`, `npm run test:watch`), TypeScript type tests (`npm run test:types`), and a dist/export smoke test (`scripts/smoke-test-pkg.mjs`, `npm run test:pkg`).
- **Agent Docs & Release Skill**: Added `AGENTS.md` and `.agents/skills/release/SKILL.md`.

### Changed
- **Dual ESM/CJS Build**: Migrated build tooling from `tsc` to `tsup` (targeting `ES2020`, `minify: false` for readable `node_modules`), outputting human-readable ESM (`dist/index.js`, `dist/index.d.ts`) and CJS (`dist/index.cjs`, `dist/index.d.cts`) bundles with sourcemaps.
- **Packaging**: Replaced `.npmignore` with a `"files"` allowlist (`dist`, `README.md`, `LICENSE`, `CHANGELOG.md`), updated the `exports` map for `tsup` outputs, and added `"sideEffects": false` in `package.json`.
- **CI & Tooling**: Updated `.github/workflows/eslintcheck.yml` to Node `20.x` & `22.x` (`actions/checkout@v4`, `actions/setup-node@v4` with npm cache, `HUSKY=0`) running `npm ci`, `npm run lint`, `npm run build`, `npm test`, `npm run test:types`, and `npm run test:pkg`; added `lint-staged` to `devDependencies`.
- **React 18 & 19 Compatibility**: Declared `"react": "^18.0.0 || ^19.0.0"` in `peerDependencies` and updated the store ref to `useRef<Store<TStore> | null>(null)` for React 19 types.

### Fixed
- **Strict Plain-Object Validation**: Tightened `createRhinoStore` validation using `Object.getPrototypeOf` to reject class instances, `Date`, `Map`, `Set`, arrays, and primitives.
- **Listener Cleanup**: Deleted empty subscriber `Set` entries from `Store`'s internal listener `Map` when the last listener for a key unsubscribes.

### Docs
- Updated `README.md`, `docs/llms.txt`, and `docs/llms-full.txt` with React 18 & 19 support, exported types, and Next.js App Router `'use client'` guidance.
- Replaced relative links to `MIGRATION_V3.md` and `README-v2.md` with full GitHub URLs in `README.md`, `docs/llms.txt`, and `docs/llms-full.txt`, and updated the CI badge in `README.md` to use the workflow filename URL.

## [3.0.0] - 2026-06-21
### Added
- **First-Class TypeScript Support**: Introduced the `createRhinoStore` factory function to automatically infer store keys and types.
- **useSyncExternalStore Architecture**: Swapped the internal architecture to an event-driven subscription model, drastically improving performance and completely eliminating "Provider Hell" (deeply nested context providers).

### Changed
- **[Breaking]** `RhinoProvider` no longer accepts a `store` prop. Instead, you initialize your store using `createRhinoStore`, which generates a custom provider and custom hooks.
- **[Breaking]** Removed legacy/undocumented exports `CombineProviders` and `createGlobalState`.
- **[Breaking]** Removed global legacy hooks (`useRhinoState`, `useRhinoValue`, `useSetRhinoState`). You must now use `createRhinoStore` to generate your hooks.
- `RhinoProvider` now uses a single unified React Context instead of generating a context for every state key.
