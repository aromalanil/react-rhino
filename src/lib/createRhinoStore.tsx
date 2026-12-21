import * as React from 'react';
import { useCallback, useSyncExternalStore } from 'react';

import { normalizePersistConfig } from './persistence';
import { CreateRhinoStoreOptions, RhinoStore } from './types';
import createRhinoProvider from './RhinoProvider';

function isPlainObject(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  if (Object.prototype.toString.call(value) !== '[object Object]') {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * React Rhino function which creates a store and returns the Provider and hooks to access and update the state.
 *
 * @param initialState Initial state object for the store
 * @param options Optional store configuration (`persist` for selective per-key persistence, `storage` for a synchronous `RhinoStorage` adapter such as `localStorage`, `sessionStorage`, or a custom `{ getItem, setItem }` object)
 * @returns An object containing the RhinoProvider and hooks
 *
 * @example
 * ```tsx
 * const store = createRhinoStore({ counter: 0 });
 * export const { RhinoProvider, useRhinoState, useRhinoValue, useSetRhinoState } = store;
 * ```
 */
export default function createRhinoStore<TStore extends Record<string, any>>(
  initialState: TStore,
  options?: CreateRhinoStoreOptions<TStore>,
): RhinoStore<TStore> {
  if (!isPlainObject(initialState)) {
    throw new Error('react-rhino: initialState must be a plain object');
  }

  const persistConfig = normalizePersistConfig(options?.persist);
  const { Provider, useRhinoContext } = createRhinoProvider(
    initialState,
    persistConfig,
    options?.storage,
  );

  function useRhinoValue<K extends keyof TStore>(key: K): TStore[K] {
    const store = useRhinoContext();
    const subscribe = useCallback((listener: () => void) => store.subscribe(key, listener), [
      store,
      key,
    ]);
    const getSnapshot = useCallback(() => store.getState(key), [store, key]);
    const getServerSnapshot = useCallback(() => store.getInitialState(key), [store, key]);
    return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  }

  function useSetRhinoState<K extends keyof TStore>(
    key: K,
  ): React.Dispatch<React.SetStateAction<TStore[K]>> {
    const store = useRhinoContext();
    const setState = useCallback(
      (updater: React.SetStateAction<TStore[K]>) => {
        store.setState(key, updater);
      },
      [store, key],
    );
    return setState;
  }

  function useRhinoState<K extends keyof TStore>(
    key: K,
  ): [TStore[K], React.Dispatch<React.SetStateAction<TStore[K]>>] {
    const value = useRhinoValue(key);
    const setValue = useSetRhinoState(key);
    return [value, setValue];
  }

  return {
    RhinoProvider: Provider,
    useRhinoState,
    useRhinoValue,
    useSetRhinoState,
  };
}
