import {
  getDefaultStorage,
  NormalizedPersistConfig,
  readPersistedValue,
  RhinoStorage,
  writePersistedValue,
} from './persistence';

export type Listener = () => void;

export class Store<TState extends Record<string, any>> {
  private initialState: TState;

  private state: TState;

  private persistConfig?: NormalizedPersistConfig<TState>;

  private storage: RhinoStorage | null;

  private listeners: Map<keyof TState, Set<Listener>>;

  constructor(
    initialState: TState,
    persistConfig?: NormalizedPersistConfig<TState>,
    storage?: RhinoStorage,
  ) {
    this.initialState = { ...initialState };
    this.state = { ...initialState };
    this.persistConfig = persistConfig;
    this.storage = persistConfig ? storage ?? getDefaultStorage() : null;
    this.listeners = new Map();

    if (this.persistConfig && this.storage) {
      (Object.keys(this.persistConfig) as Array<keyof TState>).forEach((key) => {
        const entry = this.persistConfig![key];
        if (entry) {
          this.state[key] = readPersistedValue(this.storage, entry, this.initialState[key]);
        }
      });
    }
  }

  getState<K extends keyof TState>(key: K): TState[K] {
    return this.state[key];
  }

  getInitialState<K extends keyof TState>(key: K): TState[K] {
    return this.initialState[key];
  }

  setState<K extends keyof TState>(
    key: K,
    updater: TState[K] | ((prev: TState[K]) => TState[K]),
  ): void {
    const prevValue = this.state[key];
    const newValue =
      typeof updater === 'function'
        ? (updater as (prev: TState[K]) => TState[K])(prevValue)
        : updater;

    if (!Object.is(prevValue, newValue)) {
      this.state[key] = newValue;
      const entry = this.persistConfig?.[key];
      if (entry && this.storage) {
        writePersistedValue(this.storage, entry, newValue);
      }
      const keyListeners = this.listeners.get(key);
      if (keyListeners) {
        keyListeners.forEach((listener) => listener());
      }
    }
  }

  subscribe<K extends keyof TState>(key: K, listener: Listener): () => void {
    if (!this.listeners.has(key)) {
      this.listeners.set(key, new Set());
    }
    this.listeners.get(key)!.add(listener);

    return () => {
      const listeners = this.listeners.get(key);
      if (listeners) {
        listeners.delete(listener);
        if (listeners.size === 0) {
          this.listeners.delete(key);
        }
      }
    };
  }
}
