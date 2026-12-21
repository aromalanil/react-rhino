import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import createRhinoStore from '../index';
import { getDefaultStorage, normalizePersistConfig } from '../lib/persistence';
import { Store } from '../lib/Store';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(initial));
  const storage: Storage = {
    get length() {
      return data.size;
    },
    clear: vi.fn(() => {
      data.clear();
    }),
    getItem: vi.fn((key: string) => (data.has(key) ? data.get(key)! : null)),
    key: vi.fn((index: number) => Array.from(data.keys())[index] ?? null),
    removeItem: vi.fn((key: string) => {
      data.delete(key);
    }),
    setItem: vi.fn((key: string, value: string) => {
      data.set(key, String(value));
    }),
  };
  return { storage, data };
}

function spyOnLocalStorageGetter(impl: () => Storage) {
  const originalDescriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');
  const getterSpy = vi.fn(impl);

  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    enumerable: true,
    get: getterSpy,
  });

  const restore = () => {
    if (originalDescriptor) {
      Object.defineProperty(window, 'localStorage', originalDescriptor);
    } else {
      delete ((window as unknown) as Record<string, unknown>).localStorage;
    }
  };

  return { getterSpy, restore };
}

describe('persistence', () => {
  const cleanups: Array<() => void> = [];

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()!();
    }
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('PS-1: opt-in zero cost when options.persist is omitted or {}', () => {
    const { storage } = createMemoryStorage();
    const { getterSpy, restore } = spyOnLocalStorageGetter(() => storage);
    cleanups.push(restore);

    // Omitting options entirely
    createRhinoStore({ count: 0, label: 'alpha' });
    const storeNoOptions = new Store({ count: 0, label: 'alpha' });
    storeNoOptions.setState('count', 1);
    storeNoOptions.setState('label', 'beta');

    // Passing options with empty persist map
    const emptyConfig = normalizePersistConfig<{ count: number; label: string }>({});
    expect(emptyConfig).toBeUndefined();
    createRhinoStore({ count: 0, label: 'alpha' }, { persist: {} });
    const storeEmptyPersist = new Store({ count: 0, label: 'alpha' }, emptyConfig);
    storeEmptyPersist.setState('count', 2);
    storeEmptyPersist.setState('label', 'gamma');

    expect(getterSpy).toHaveBeenCalledTimes(0);
    expect(storage.getItem).toHaveBeenCalledTimes(0);
    expect(storage.setItem).toHaveBeenCalledTimes(0);
  });

  it('PS-2: selective keys only touch storage; omitted keys remain strictly in memory', () => {
    window.localStorage.setItem('theme', JSON.stringify('dark'));
    window.localStorage.setItem('workspace', JSON.stringify('should-not-hydrate'));

    const persistConfig = normalizePersistConfig<{ theme: string; workspace: string }>({
      theme: true,
    });
    const store = new Store({ theme: 'light', workspace: 'default' }, persistConfig);

    expect(store.getState('theme')).toBe('dark');
    expect(store.getState('workspace')).toBe('default');

    store.setState('workspace', 'scratch');
    expect(store.getState('workspace')).toBe('scratch');
    expect(window.localStorage.getItem('workspace')).toBe(JSON.stringify('should-not-hydrate'));

    store.setState('theme', 'solarized');
    expect(window.localStorage.getItem('theme')).toBe(JSON.stringify('solarized'));
  });

  it('PS-3: true shorthand persists under the store property name using JSON codecs', () => {
    window.localStorage.setItem('prefs', JSON.stringify({ fontSize: 16, wrap: true }));

    const persistConfig = normalizePersistConfig<{ prefs: { fontSize: number; wrap: boolean } }>({
      prefs: true,
    });
    const store = new Store({ prefs: { fontSize: 14, wrap: false } }, persistConfig);

    expect(store.getState('prefs')).toEqual({ fontSize: 16, wrap: true });

    const nextPrefs = { fontSize: 18, wrap: true };
    store.setState('prefs', nextPrefs);
    expect(window.localStorage.getItem('prefs')).toBe(JSON.stringify(nextPrefs));
  });

  it('PS-4: supports custom { key } and falls back to property name when key is empty string', () => {
    window.localStorage.setItem('app.colorMode', JSON.stringify('dark'));
    window.localStorage.setItem('fallbackProp', JSON.stringify(42));

    const persistConfig = normalizePersistConfig<{ colorMode: string; fallbackProp: number }>({
      colorMode: { key: 'app.colorMode' },
      fallbackProp: { key: '' },
    });
    const store = new Store({ colorMode: 'light', fallbackProp: 0 }, persistConfig);

    expect(store.getState('colorMode')).toBe('dark');
    expect(store.getState('fallbackProp')).toBe(42);

    store.setState('colorMode', 'dim');
    store.setState('fallbackProp', 99);

    expect(window.localStorage.getItem('app.colorMode')).toBe(JSON.stringify('dim'));
    expect(window.localStorage.getItem('colorMode')).toBeNull();
    expect(window.localStorage.getItem('fallbackProp')).toBe(JSON.stringify(99));
    expect(window.localStorage.getItem('')).toBeNull();
  });

  it('PS-5: runtime false/undefined entries do not crash and do not touch storage', () => {
    const { storage } = createMemoryStorage();
    const { getterSpy, restore } = spyOnLocalStorageGetter(() => storage);
    cleanups.push(restore);

    const runtimePersist = { a: false, b: undefined } as any;
    const persistConfig = normalizePersistConfig<{ a: number; b: string }>(runtimePersist);
    expect(persistConfig).toBeUndefined();

    expect(() => createRhinoStore({ a: 1, b: 'ok' }, { persist: runtimePersist })).not.toThrow();

    const store = new Store({ a: 1, b: 'ok' }, persistConfig);
    store.setState('a', 2);
    store.setState('b', 'updated');

    expect(store.getState('a')).toBe(2);
    expect(store.getState('b')).toBe('updated');
    expect(getterSpy).toHaveBeenCalledTimes(0);
    expect(storage.getItem).toHaveBeenCalledTimes(0);
    expect(storage.setItem).toHaveBeenCalledTimes(0);
  });

  it('PS-6: hydrates falsy stored values faithfully (false, 0, "", null)', () => {
    window.localStorage.setItem('flag', 'false');
    window.localStorage.setItem('count', '0');
    window.localStorage.setItem('text', '""');
    window.localStorage.setItem('nullable', 'null');

    const persistConfig = normalizePersistConfig<{
      flag: boolean;
      count: number;
      text: string;
      nullable: string | null;
    }>({
      flag: true,
      count: true,
      text: true,
      nullable: true,
    });

    const store = new Store(
      {
        flag: true,
        count: 10,
        text: 'non-empty',
        nullable: 'present' as string | null,
      },
      persistConfig,
    );

    expect(store.getState('flag')).toBe(false);
    expect(store.getState('count')).toBe(0);
    expect(store.getState('text')).toBe('');
    expect(store.getState('nullable')).toBeNull();
  });

  it('PS-7: missing key (null) and corrupt JSON fall back to initialState[key] without throwing', () => {
    window.localStorage.setItem('corrupt', '{broken');

    const persistConfig = normalizePersistConfig<{ missing: string; corrupt: { a: number } }>({
      missing: true,
      corrupt: true,
    });

    let store: Store<{ missing: string; corrupt: { a: number } }> | undefined;
    expect(() => {
      store = new Store({ missing: 'default-val', corrupt: { a: 7 } }, persistConfig);
    }).not.toThrow();

    expect(store?.getState('missing')).toBe('default-val');
    expect(store?.getState('corrupt')).toEqual({ a: 7 });
  });

  it('PS-8: validate returning false or throwing skips normalize and falls back to initialState', () => {
    window.localStorage.setItem('rejected', JSON.stringify('bad'));
    window.localStorage.setItem('throwing', JSON.stringify('boom'));

    const normalizeRejected = vi.fn((v: unknown) => String(v).toUpperCase());
    const normalizeThrowing = vi.fn((v: unknown) => String(v).toUpperCase());

    const persistConfig = normalizePersistConfig<{ rejected: string; throwing: string }>({
      rejected: {
        validate: (value) => value === 'good',
        normalize: normalizeRejected,
      },
      throwing: {
        validate: () => {
          throw new Error('validate failed');
        },
        normalize: normalizeThrowing,
      },
    });

    const store = new Store({ rejected: 'fallback-a', throwing: 'fallback-b' }, persistConfig);

    expect(store.getState('rejected')).toBe('fallback-a');
    expect(store.getState('throwing')).toBe('fallback-b');
    expect(normalizeRejected).toHaveBeenCalledTimes(0);
    expect(normalizeThrowing).toHaveBeenCalledTimes(0);
  });

  it('PS-9: normalize resolves latest preset on mount with 0 extra setItem writes; throwing falls back', () => {
    const presets = {
      dracula: { id: 'dracula', accent: '#bd93f9', version: 2 },
      nord: { id: 'nord', accent: '#88c0d0', version: 2 },
    };

    const { storage } = createMemoryStorage({
      theme: JSON.stringify({ id: 'dracula', accent: '#old', version: 1 }),
      brokenNorm: JSON.stringify('value'),
    });

    const persistConfig = normalizePersistConfig<{
      theme: { id: string; accent: string; version: number };
      brokenNorm: string;
    }>({
      theme: {
        normalize: (value) => {
          const id = (value as { id?: string })?.id;
          return id && id in presets ? presets[id as keyof typeof presets] : presets.nord;
        },
      },
      brokenNorm: {
        normalize: () => {
          throw new Error('normalize boom');
        },
      },
    });

    const store = new Store(
      { theme: presets.nord, brokenNorm: 'safe-default' },
      persistConfig,
      storage,
    );

    expect(store.getState('theme')).toBe(presets.dracula);
    expect(store.getState('brokenNorm')).toBe('safe-default');
    expect(storage.setItem).toHaveBeenCalledTimes(0);
  });

  it('PS-10: shouldPersist returning false skips setItem while updating memory and notifying listeners', () => {
    const { storage } = createMemoryStorage({
      mode: JSON.stringify('saved'),
    });

    const persistConfig = normalizePersistConfig<{ mode: string }>({
      mode: {
        shouldPersist: (value) => value !== 'ephemeral',
      },
    });

    const store = new Store({ mode: 'default' }, persistConfig, storage);
    const listener = vi.fn();
    store.subscribe('mode', listener);

    store.setState('mode', 'ephemeral');

    expect(store.getState('mode')).toBe('ephemeral');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(storage.setItem).toHaveBeenCalledTimes(0);
    expect(storage.getItem('mode')).toBe(JSON.stringify('saved'));

    store.setState('mode', 'persisted');
    expect(store.getState('mode')).toBe('persisted');
    expect(listener).toHaveBeenCalledTimes(2);
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    expect(storage.getItem('mode')).toBe(JSON.stringify('persisted'));
  });

  it('PS-11: supports custom serialize/deserialize and handles thrown errors gracefully', () => {
    const { storage } = createMemoryStorage({
      tags: 'a|b|c',
      badDeserialize: 'oops',
    });

    const persistConfig = normalizePersistConfig<{
      tags: string[];
      badDeserialize: string;
      badSerialize: number;
    }>({
      tags: {
        serialize: (value) => value.join('|'),
        deserialize: (raw) => raw.split('|'),
      },
      badDeserialize: {
        deserialize: () => {
          throw new Error('decode error');
        },
      },
      badSerialize: {
        serialize: () => {
          throw new Error('encode error');
        },
      },
    });

    const store = new Store(
      { tags: [] as string[], badDeserialize: 'fallback', badSerialize: 0 },
      persistConfig,
      storage,
    );

    expect(store.getState('tags')).toEqual(['a', 'b', 'c']);
    expect(store.getState('badDeserialize')).toBe('fallback');

    store.setState('tags', ['x', 'y']);
    expect(storage.getItem('tags')).toBe('x|y');

    const listener = vi.fn();
    store.subscribe('badSerialize', listener);

    expect(() => store.setState('badSerialize', 42)).not.toThrow();
    expect(store.getState('badSerialize')).toBe(42);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(storage.getItem('badSerialize')).toBeNull();
  });

  it('PS-12: handles SecurityError and QuotaExceededError without crashing', () => {
    // Getter throwing SecurityError
    const { restore } = spyOnLocalStorageGetter(() => {
      const err = new Error('Access denied');
      err.name = 'SecurityError';
      throw err;
    });
    cleanups.push(restore);

    expect(getDefaultStorage()).toBeNull();

    const persistConfig = normalizePersistConfig<{ count: number }>({ count: true });
    let secStore: Store<{ count: number }> | undefined;
    expect(() => {
      secStore = new Store({ count: 5 }, persistConfig);
    }).not.toThrow();
    expect(secStore?.getState('count')).toBe(5);
    expect(() => secStore?.setState('count', 6)).not.toThrow();
    expect(secStore?.getState('count')).toBe(6);

    // getItem throwing & setItem throwing QuotaExceededError
    const failingStorage: Storage = {
      length: 0,
      clear: vi.fn(),
      key: vi.fn(() => null),
      removeItem: vi.fn(),
      getItem: vi.fn(() => {
        const err = new Error('Blocked');
        err.name = 'SecurityError';
        throw err;
      }),
      setItem: vi.fn(() => {
        const err = new Error('Quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }),
    };

    const store = new Store({ count: 10 }, persistConfig, failingStorage);
    expect(store.getState('count')).toBe(10);

    const listener = vi.fn();
    store.subscribe('count', listener);

    expect(() => store.setState('count', 20)).not.toThrow();
    expect(store.getState('count')).toBe(20);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(failingStorage.setItem).toHaveBeenCalledTimes(1);
  });

  it('PS-13: getDefaultStorage returns null safely when window is undefined', () => {
    vi.stubGlobal('window', undefined);

    expect(() => getDefaultStorage()).not.toThrow();
    expect(getDefaultStorage()).toBeNull();

    const persistConfig = normalizePersistConfig<{ count: number }>({ count: true });
    const store = new Store({ count: 3 }, persistConfig);
    expect(store.getState('count')).toBe(3);

    store.setState('count', 4);
    expect(store.getState('count')).toBe(4);
  });

  it('PS-14: Object.is-equal setState skips setItem; custom storage never touches window.localStorage', () => {
    const { storage: windowStorage } = createMemoryStorage();
    const { getterSpy, restore } = spyOnLocalStorageGetter(() => windowStorage);
    cleanups.push(restore);

    const { storage: customStorage } = createMemoryStorage({
      value: JSON.stringify(10),
    });

    const persistConfig = normalizePersistConfig<{ value: number; nanValue: number }>({
      value: true,
      nanValue: true,
    });

    const store = new Store({ value: 0, nanValue: Number.NaN }, persistConfig, customStorage);
    expect(store.getState('value')).toBe(10);

    // No-op updates (strict equality and Object.is(NaN, NaN))
    store.setState('value', 10);
    store.setState('nanValue', Number.NaN);

    expect(customStorage.setItem).toHaveBeenCalledTimes(0);

    // Real update writes only to custom storage
    store.setState('value', 11);
    expect(customStorage.setItem).toHaveBeenCalledTimes(1);
    expect(customStorage.setItem).toHaveBeenCalledWith('value', '11');

    expect(getterSpy).toHaveBeenCalledTimes(0);
    expect(windowStorage.getItem).toHaveBeenCalledTimes(0);
    expect(windowStorage.setItem).toHaveBeenCalledTimes(0);
  });

  it('PS-15: getInitialState always returns original unhydrated default after hydration and setState', () => {
    window.localStorage.setItem('theme', JSON.stringify('dark'));
    window.localStorage.setItem('count', JSON.stringify(42));

    const persistConfig = normalizePersistConfig<{ theme: string; count: number }>({
      theme: true,
      count: true,
    });

    const store = new Store({ theme: 'light', count: 0 }, persistConfig);

    expect(store.getState('theme')).toBe('dark');
    expect(store.getState('count')).toBe(42);
    expect(store.getInitialState('theme')).toBe('light');
    expect(store.getInitialState('count')).toBe(0);

    store.setState('theme', 'nord');
    store.setState('count', 100);

    expect(store.getState('theme')).toBe('nord');
    expect(store.getState('count')).toBe(100);
    expect(store.getInitialState('theme')).toBe('light');
    expect(store.getInitialState('count')).toBe(0);
  });

  it('PS-16: handles throwing shouldPersist, undefined serialization, and minimal RhinoStorage', () => {
    const map = new Map<string, string>();
    const minimalStorage = {
      getItem: vi.fn((key: string) => map.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => {
        map.set(key, value);
      }),
    };

    const persistConfig = normalizePersistConfig<{
      note: string;
      optional: string | undefined;
    }>({
      note: {
        shouldPersist: () => {
          throw new Error('predicate boom');
        },
      },
      optional: true,
    });

    const store = new Store(
      { note: 'initial', optional: 'default' as string | undefined },
      persistConfig,
      minimalStorage,
    );

    const noteListener = vi.fn();
    store.subscribe('note', noteListener);

    // Throwing shouldPersist skips setItem without tearing state or skipping listeners
    expect(() => store.setState('note', 'updated')).not.toThrow();
    expect(store.getState('note')).toBe('updated');
    expect(noteListener).toHaveBeenCalledTimes(1);
    expect(minimalStorage.setItem).toHaveBeenCalledTimes(0);

    // JSON.stringify(undefined) returns undefined -> setItem must be skipped
    store.setState('optional', undefined);
    expect(store.getState('optional')).toBeUndefined();
    expect(minimalStorage.setItem).toHaveBeenCalledTimes(0);
  });
});
