import * as React from 'react';
import { createContext, useContext, useRef } from 'react';

import { NormalizedPersistConfig, RhinoStorage } from './persistence';
import { Store } from './Store';

export interface RhinoProviderProps {
  children: React.ReactNode;
}

export default function createRhinoProvider<TStore extends Record<string, any>>(
  initialState: TStore,
  persistConfig?: NormalizedPersistConfig<TStore>,
  storage?: RhinoStorage,
) {
  const RhinoContext = createContext<Store<TStore> | null>(null);

  const Provider: React.FC<RhinoProviderProps> = ({ children }) => {
    const storeRef = useRef<Store<TStore> | null>(null);
    if (!storeRef.current) {
      storeRef.current = new Store(initialState, persistConfig, storage);
    }

    return <RhinoContext.Provider value={storeRef.current}>{children}</RhinoContext.Provider>;
  };

  Provider.displayName = 'RhinoProvider';

  const useRhinoContext = () => {
    const context = useContext(RhinoContext);
    if (!context) {
      throw new Error('react-rhino: hooks must be used within a RhinoProvider');
    }
    return context;
  };

  return { Provider, useRhinoContext };
}
