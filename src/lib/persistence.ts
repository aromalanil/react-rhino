/**
 * Minimal synchronous storage contract required for persistence.
 * Both `window.localStorage` and `window.sessionStorage` satisfy this interface,
 * as does any custom adapter implementing `getItem` and `setItem`.
 */
export interface RhinoStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export interface PersistKeyOptions<T> {
  /** Custom storage key. Defaults to the store property name (empty string also falls back to property name). */
  key?: string;
  /** Converts state value to string before saving. Defaults to `JSON.stringify`. */
  serialize?: (value: T) => string;
  /** Parses raw string from storage. Defaults to `JSON.parse`. Throwing falls back to `initialState[key]`. */
  deserialize?: (raw: string) => unknown;
  /** Validates deserialized value. Returning `false` or throwing skips `normalize` and falls back to `initialState[key]`. */
  validate?: (value: unknown) => boolean;
  /** Transforms validated value on read (e.g. map stored theme object back to latest preset). Throwing falls back to `initialState[key]`. */
  normalize?: (value: unknown) => T;
  /** Called before saving. Returning `false` or throwing skips `setItem` (leaves previously saved value untouched). */
  shouldPersist?: (value: T) => boolean;
}

export type PersistEntry<T> = true | PersistKeyOptions<T>;

export type PersistConfig<TStore extends Record<string, any>> = {
  [K in keyof TStore]?: PersistEntry<TStore[K]>;
};

export interface NormalizedPersistEntry<T> {
  key: string;
  serialize: (value: T) => string;
  deserialize: (raw: string) => unknown;
  validate?: (value: unknown) => boolean;
  normalize?: (value: unknown) => T;
  shouldPersist?: (value: T) => boolean;
}

export type NormalizedPersistConfig<TStore extends Record<string, any>> = Partial<
  {
    [K in keyof TStore]: NormalizedPersistEntry<TStore[K]>;
  }
>;

export function getDefaultStorage(): RhinoStorage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function normalizePersistConfig<TStore extends Record<string, any>>(
  persist?: PersistConfig<TStore>,
): NormalizedPersistConfig<TStore> | undefined {
  if (!persist) return undefined;

  const result: NormalizedPersistConfig<TStore> = {};
  let hasEntries = false;

  (Object.keys(persist) as Array<keyof TStore>).forEach((prop) => {
    const entry = persist[prop];
    // Runtime guard for JS callers passing undefined/false
    if (!entry) return;

    const opts: PersistKeyOptions<TStore[typeof prop]> = entry === true ? {} : entry;

    result[prop] = {
      key: opts.key || String(prop),
      serialize: opts.serialize ?? JSON.stringify,
      deserialize: opts.deserialize ?? JSON.parse,
      validate: opts.validate,
      normalize: opts.normalize,
      shouldPersist: opts.shouldPersist,
    };
    hasEntries = true;
  });

  // Return undefined when no keys are opted in so storage is never touched
  return hasEntries ? result : undefined;
}

export function readPersistedValue<T>(
  storage: RhinoStorage | null,
  entry: NormalizedPersistEntry<T>,
  fallback: T,
): T {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(entry.key);
    if (raw === null) return fallback;
    const parsed = entry.deserialize(raw);
    if (entry.validate && !entry.validate(parsed)) return fallback;
    return entry.normalize ? entry.normalize(parsed) : (parsed as T);
  } catch {
    return fallback;
  }
}

export function writePersistedValue<T>(
  storage: RhinoStorage | null,
  entry: NormalizedPersistEntry<T>,
  value: T,
): void {
  if (!storage) return;
  try {
    if (entry.shouldPersist && !entry.shouldPersist(value)) return;
    const serialized = entry.serialize(value);
    if (serialized !== undefined) {
      storage.setItem(entry.key, serialized);
    }
  } catch {
    // Gracefully ignore predicate, serialization, QuotaExceededError, or SecurityError errors
  }
}
