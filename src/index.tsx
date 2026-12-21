import createRhinoStore from './lib/createRhinoStore';
import type { CreateRhinoStoreOptions, RhinoStore } from './lib/types';
import type { RhinoProviderProps } from './lib/RhinoProvider';
import type {
  PersistConfig,
  PersistEntry,
  PersistKeyOptions,
  RhinoStorage,
} from './lib/persistence';

export { createRhinoStore };
export type {
  RhinoStore,
  RhinoProviderProps,
  CreateRhinoStoreOptions,
  PersistConfig,
  PersistEntry,
  PersistKeyOptions,
  RhinoStorage,
};
export default createRhinoStore;
