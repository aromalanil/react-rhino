<div align="center">
  <h1>🦏 React Rhino</h1>
  <p><strong>Share state across components like <code>useState</code> — in 1.14 KB.</strong></p>
  <p>Zero dependencies. Only re-renders what changed. TypeScript autocomplete out of the box.</p>

  [![NPM Version](https://img.shields.io/npm/v/react-rhino?style=flat-square&color=blue)](https://www.npmjs.com/package/react-rhino)
  [![Bundle Size](https://img.shields.io/bundlephobia/minzip/react-rhino?style=flat-square&label=minzip)](https://bundlephobia.com/result?p=react-rhino)
  [![CI](https://github.com/aromalanil/react-rhino/actions/workflows/eslintcheck.yml/badge.svg?style=flat-square)](https://github.com/aromalanil/react-rhino/actions/workflows/eslintcheck.yml)
  [![GitHub license](https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square)](https://github.com/aromalanil/react-rhino/blob/master/LICENSE)

  <p><sub>Upgrading from v2? See the <a href="https://github.com/aromalanil/react-rhino/blob/master/MIGRATION_V3.md">v3 migration guide</a> or <a href="https://github.com/aromalanil/react-rhino/blob/master/README-v2.md">v2 README</a>.</sub></p>
</div>

```tsx
// store.ts — plain object in, typed hooks out
import createRhinoStore from 'react-rhino';

export const { RhinoProvider, useRhinoState, useRhinoValue, useSetRhinoState } =
  createRhinoStore({ count: 0, darkMode: true });
```

```tsx
// Anywhere inside <RhinoProvider>
const [count, setCount] = useRhinoState('count'); // just like useState
const setDark = useSetRhinoState('darkMode');     // write-only: never re-renders
```

---

## Install

```bash
npm install react-rhino   # or: pnpm add react-rhino / yarn add react-rhino
```

Requires **React 18 or 19** (`"react": "^18.0.0 || ^19.0.0"`).

---

## Quick Start

Wrap your app (or just a subtree) with `<RhinoProvider>` from `./store`, then use the hooks anywhere inside:

```tsx
// App.tsx
import { RhinoProvider, useRhinoState, useSetRhinoState } from './store';

function Counter() {
  const [count, setCount] = useRhinoState('count');
  return <button onClick={() => setCount((prev) => prev + 1)}>Count: {count}</button>;
}

function ResetButton() {
  // Only writes state — never re-renders when "count" changes
  const setCount = useSetRhinoState('count');
  return <button onClick={() => setCount(0)}>Reset</button>;
}

export default function App() {
  return (
    <RhinoProvider>
      <Counter />
      <ResetButton />
    </RhinoProvider>
  );
}
```

That's the entire core API. No action types, no reducers, no selectors, no null-checks on Context.

---

## If you know `useState`, you already know React Rhino

| | React `useState` | React Rhino |
| --- | --- | --- |
| **Scope** | Single component | Any component inside `<RhinoProvider>` |
| **Read + update** | `const [count, setCount] = useState(0)` | `const [count, setCount] = useRhinoState('count')` |
| **Read only** | `count` | `const count = useRhinoValue('count')` |
| **Update only** | `setCount` | `const setCount = useSetRhinoState('count')` *(stable ref, never re-renders)* |
| **Functional updates** | `setCount((prev) => prev + 1)` | `setCount((prev) => prev + 1)` |
| **Skips identical updates** | `Object.is(prev, next)` | `Object.is(prev, next)` |
| **Re-renders on change** | Component + unmemoized children | **Only** components reading that key |

### Why not just Context or Zustand?
- **vs. React Context**: Updating `count` won't re-render components that only read `darkMode`, and you don't have to write `createContext`, a custom provider, or null-check boilerplate.
- **vs. Zustand**: State stays scoped inside `<RhinoProvider>` instead of living in a global singleton — great for isolated subtrees, SSR requests, and tests. If you need middleware, derived selectors, devtools, or `store.getState()` outside React, **Zustand** (or **Redux Toolkit** / **Jotai**) is a better fit.

---

## Good to Know

- **Nested objects & arrays**: Same rule as `useState` — pass a new reference (`setUser((prev) => ({ ...prev, name }))`). Subscriptions are tracked per top-level key.
- **Multiple stores**: Rename the destructured exports (`const { RhinoProvider: AuthProvider, useRhinoState: useAuthState } = createRhinoStore(...)`).
- **Outside React?**: No — state lives inside `<RhinoProvider>`, so hooks must be called inside the provider (calling them outside throws a clear error).
- **Initial state check**: The top-level `initialState` passed to `createRhinoStore` must be a plain object (its individual field values can be anything — objects, arrays, `Date`, functions, `null`, etc.).
- **Built lean**: **1.14 KB** minzipped ESM (`1.67 KB` gzipped unminified), zero runtime dependencies, powered by React's `useSyncExternalStore`, ESM + CJS with bundled TypeScript types, and tree-shakeable (`"sideEffects": false`).

---

## Optional Extra: Persistence

Need a few keys to survive a page refresh? Opt in per key — anything you omit stays in memory, and when `persist` is unused React Rhino never touches `localStorage`:

```tsx
export const { RhinoProvider, useRhinoState, useRhinoValue, useSetRhinoState } =
  createRhinoStore(
    {
      darkMode: true,
      workspace: '', // omitted -> stays strictly in memory
    },
    {
      persist: { darkMode: true },
    },
  );
```

<details>
<summary><strong>Full persistence options, custom storage, codecs & edge cases</strong></summary>

### `createRhinoStore(initialState, options?)` Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `persist` | `PersistConfig<TStore>` | `undefined` | Maps store keys to `true` or a `PersistKeyOptions<T>` object. Omit a key to keep it strictly in memory (TypeScript rejects `false` and bare strings to prevent config typos). |
| `storage` | `RhinoStorage` | `window.localStorage` | Synchronous storage backend used for all opted-in keys. |

### Per-Key Options (`PersistKeyOptions<T>`)

Pass `true` to persist a key under its property name with `JSON.stringify` / `JSON.parse`, or pass an object with any combination of:

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `key` | `string` | Store property name | Storage key to read/write. An empty string (`''`) also falls back to the property name. |
| `serialize` | `(value: T) => string` | `JSON.stringify` | Converts the state value to a string before calling `storage.setItem`. |
| `deserialize` | `(raw: string) => unknown` | `JSON.parse` | Parses the raw string returned by `storage.getItem`. Throwing falls back to `initialState[key]`. |
| `validate` | `(value: unknown) => boolean` | `undefined` | Runs after `deserialize`. Returning `false` or throwing skips `normalize` and falls back to `initialState[key]`. |
| `normalize` | `(value: unknown) => T` | `undefined` | Runs after `validate` to transform the parsed value on read (no extra `setItem` write is made). Throwing falls back to `initialState[key]`. |
| `shouldPersist` | `(value: T) => boolean` | `undefined` | Runs before writing. Returning `false` or throwing skips `setItem` (leaving any previously stored value untouched) while still updating React state. |

**Lifecycle order:**
- **On mount (hydration):** `storage.getItem(key)` → `deserialize(raw)` → `validate(parsed)` → `normalize(parsed)` (falls back to `initialState[key]` if missing or any step fails/throws).
- **On update (`setState`):** checks `!Object.is(prev, next)` → updates memory → checks `shouldPersist(next)` → `serialize(next)` → `storage.setItem(key, serialized)` → notifies subscribers.

### Complete Example

```tsx
import createRhinoStore from 'react-rhino';

const THEME_PRESETS = {
  midnight: { id: 'midnight', accent: '#6366f1' },
  forest: { id: 'forest', accent: '#22c55e' },
};

export const { RhinoProvider, useRhinoState, useRhinoValue, useSetRhinoState } =
  createRhinoStore(
    {
      darkMode: true,
      isCodeDark: false,
      activeTheme: THEME_PRESETS.midnight,
      draft: '',
      workspace: '', // omitted -> strictly in memory
    },
    {
      persist: {
        // Shorthand: persist under "darkMode" with JSON codecs
        darkMode: true,

        // Custom storage key
        isCodeDark: { key: 'codeDarkMode' },

        // Validate & normalize on read (map stored object back to latest preset)
        activeTheme: {
          key: 'theme',
          validate: (v) =>
            typeof v === 'object' && v !== null && 'id' in v && (v as { id: string }).id in THEME_PRESETS,
          normalize: (v) => THEME_PRESETS[(v as { id: keyof typeof THEME_PRESETS }).id],
        },

        // Conditional writes & custom key
        draft: {
          key: 'app:draft',
          validate: (v) => typeof v === 'string',
          shouldPersist: (value) => value.length > 0,
        },
      },
    },
  );
```

### Custom Storage (`storage`)

React Rhino only calls **`getItem(key)`** and **`setItem(key, value)`**, represented by the minimal `RhinoStorage` interface:

```ts
interface RhinoStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}
```

Both **`window.localStorage`** (default) and **`window.sessionStorage`** share the Web Storage API and satisfy `RhinoStorage` out of the box:

```tsx
createRhinoStore(
  { draft: '' },
  {
    persist: { draft: true },
    storage: window.sessionStorage, // cleared when the tab closes
  },
);
```

You can also pass any synchronous adapter (for example, an in-memory map for tests/Storybook, or a prefixed/encrypted wrapper) without implementing `removeItem`, `clear`, `key`, or `length`:

```tsx
import createRhinoStore, { type RhinoStorage } from 'react-rhino';

const memoryMap = new Map<string, string>();
const memoryStorage: RhinoStorage = {
  getItem: (key) => memoryMap.get(key) ?? null,
  setItem: (key, value) => {
    memoryMap.set(key, value);
  },
};

export const store = createRhinoStore(
  { count: 0 },
  { persist: { count: true }, storage: memoryStorage },
);
```

> Note: `RhinoStorage` is strictly **synchronous** (no IndexedDB, `AsyncStorage`, or cross-tab `storage` event syncing).

### Custom Codecs (`serialize` / `deserialize`)

```tsx
createRhinoStore(
  { updatedAt: new Date(0) },
  {
    persist: {
      updatedAt: {
        serialize: (date) => date.toISOString(),
        deserialize: (raw) => new Date(raw),
        validate: (v) => v instanceof Date && !Number.isNaN(v.getTime()),
      },
    },
  },
);
```

### Guarantees & Edge Cases

- **Zero cost when unused**: Omitting `options.persist` (or passing `{}`) never accesses `window.localStorage`. Supplying a custom `storage` also never touches `window.localStorage`.
- **No-op updates skipped**: `Object.is`-equal updates (including `NaN` → `NaN`) never call `storage.setItem`.
- **Falsy & `undefined` values**: Stored `'false'`, `'0'`, `'""'`, and `'null'` hydrate faithfully. When `serialize` returns `undefined` (for example, `JSON.stringify(undefined)`), `setItem` is skipped so the literal string `"undefined"` is never written.
- **Fault-tolerant I/O**: Missing `window` (SSR/Node), `SecurityError`, `QuotaExceededError`, corrupt JSON, failed `validate`, and thrown `deserialize` / `normalize` / `shouldPersist` / `serialize` never crash your app. Read errors fall back to `initialState[key]`; write errors skip `setItem` while updating in-memory state and notifying subscribers (no torn state).
- **SPA vs. SSR hydration**:
  - **SPAs (`createRoot`)**: Opted-in keys hydrate synchronously when `<RhinoProvider>` mounts — render #1 shows the persisted value with no flash.
  - **SSR (`renderToString` / `hydrateRoot`)**: `useSyncExternalStore` receives `initialState` as `getServerSnapshot`, matching server-rendered HTML with zero hydration mismatch warnings, then syncs to persisted client values.
- **Fresh provider mounts**: Each `<RhinoProvider>` mount creates a new store instance and reads the latest value from storage (no module re-import needed).
- **Runtime JS safety**: Falsy entries passed by plain JS callers (such as `false` or `undefined`) are safely ignored without touching storage.

</details>

---

## Next.js App Router

Add `'use client'` at the top of your `store.ts` file because `createRhinoStore()` calls `createContext` at module top level:

```tsx
'use client';

import createRhinoStore from 'react-rhino';

export const { RhinoProvider, useRhinoState, useRhinoValue, useSetRhinoState } =
  createRhinoStore({
    darkMode: true,
    count: 0,
  });
```

---

## TypeScript Types

React Rhino exports both default and named `createRhinoStore`, plus these helper types:

```tsx
import createRhinoStore, {
  type CreateRhinoStoreOptions,
  type PersistConfig,
  type PersistEntry,
  type PersistKeyOptions,
  type RhinoProviderProps,
  type RhinoStorage,
  type RhinoStore,
} from 'react-rhino';
```

- `RhinoStore<TStore>` — Return type of `createRhinoStore(initialState, options?)`.
- `RhinoProviderProps` — Props for `RhinoProvider` (`{ children: React.ReactNode }`).
- `CreateRhinoStoreOptions<TStore>` — Optional second argument to `createRhinoStore` (`{ persist?, storage? }`).
- `PersistConfig<TStore>` — Map of store keys to `PersistEntry<TStore[K]>`.
- `PersistEntry<T>` — `true | PersistKeyOptions<T>`.
- `PersistKeyOptions<T>` — Per-key persistence options (`key`, `serialize`, `deserialize`, `validate`, `normalize`, `shouldPersist`).
- `RhinoStorage` — Minimal synchronous storage contract (`getItem`, `setItem`).

---

## Feedback & Contributing

Check out the [example app](https://github.com/aromalanil/react-rhino/tree/master/example), or open an [issue](https://github.com/aromalanil/react-rhino/issues) / PR if you spot a bug or have an idea.
If React Rhino saved you some boilerplate, a **star on GitHub** helps other React developers find it.

<div align="center">
  <p>Built by <a href="https://aromalanil.in">Aromal Anil</a> · <a href="https://github.com/aromalanil/react-rhino/blob/master/LICENSE">MIT License</a></p>
</div>
