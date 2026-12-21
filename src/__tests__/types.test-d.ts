import type * as React from 'react';
import { expectTypeOf } from 'vitest';

import createRhinoStoreDefault, { createRhinoStore } from '../index';
import type { RhinoProviderProps, RhinoStore } from '../index';

interface AppState {
  count: number;
  name: string;
  active: boolean;
  nullable: string | null;
  callback: (value: number) => string;
}

const store = createRhinoStore<AppState>({
  count: 0,
  name: 'rhino',
  active: true,
  nullable: null,
  callback: (value) => String(value),
});

const defaultStore = createRhinoStoreDefault({ flag: false, total: 1 });

// T-1: Verify exported types & default/named export equivalence
expectTypeOf(createRhinoStoreDefault).toEqualTypeOf(createRhinoStore);
expectTypeOf(store).toEqualTypeOf<RhinoStore<AppState>>();
expectTypeOf<RhinoProviderProps>().toMatchTypeOf<{ children: React.ReactNode }>();
expectTypeOf(store.RhinoProvider).toEqualTypeOf<React.FC<RhinoProviderProps>>();
expectTypeOf(defaultStore).toEqualTypeOf<RhinoStore<{ flag: boolean; total: number }>>();

// Valid key inference & setter types
function testValidUsage() {
  const count = store.useRhinoValue('count');
  const name = store.useRhinoValue('name');
  const active = store.useRhinoValue('active');
  const nullable = store.useRhinoValue('nullable');
  const callback = store.useRhinoValue('callback');

  expectTypeOf(count).toEqualTypeOf<number>();
  expectTypeOf(name).toEqualTypeOf<string>();
  expectTypeOf(active).toEqualTypeOf<boolean>();
  expectTypeOf(nullable).toEqualTypeOf<string | null>();
  expectTypeOf(callback).toEqualTypeOf<(value: number) => string>();

  const setCount = store.useSetRhinoState('count');
  expectTypeOf(setCount).toEqualTypeOf<React.Dispatch<React.SetStateAction<number>>>();
  setCount(10);
  setCount((prev) => prev + 1);

  const [stateName, setStateName] = store.useRhinoState('name');
  expectTypeOf(stateName).toEqualTypeOf<string>();
  expectTypeOf(setStateName).toEqualTypeOf<React.Dispatch<React.SetStateAction<string>>>();
  setStateName('updated');
  setStateName((prev) => `${prev}!`);

  const setNullable = store.useSetRhinoState('nullable');
  setNullable(null);
  setNullable('present');
  setNullable((prev) => (prev ? null : 'fallback'));

  const setCallback = store.useSetRhinoState('callback');
  setCallback(() => (value: number) => value.toFixed(2));
}

// Invalid keys & wrong setter values must fail type-checking
function testInvalidUsage() {
  // @ts-expect-error invalid key on useRhinoValue
  store.useRhinoValue('nonExistent');

  // @ts-expect-error invalid key on useSetRhinoState
  store.useSetRhinoState('nonExistent');

  // @ts-expect-error invalid key on useRhinoState
  store.useRhinoState('nonExistent');

  const setCount = store.useSetRhinoState('count');
  // @ts-expect-error wrong direct value type on useSetRhinoState
  setCount('not-a-number');
  // @ts-expect-error wrong functional updater return type on useSetRhinoState
  setCount((prev) => String(prev));

  const [, setStateActive] = store.useRhinoState('active');
  // @ts-expect-error wrong direct value type on useRhinoState setter
  setStateActive(123);
  // @ts-expect-error wrong functional updater return type on useRhinoState setter
  setStateActive(() => 'true');

  // @ts-expect-error non-object primitive initialState
  createRhinoStore(42);
  // @ts-expect-error null initialState
  createRhinoStore(null);
  // @ts-expect-error undefined initialState
  createRhinoStore(undefined);
  // @ts-expect-error string initialState
  createRhinoStore('invalid');
}

void testValidUsage;
void testInvalidUsage;
