import { describe, expect, it, vi } from 'vitest';

import { Store } from '../lib/Store';

describe('Store', () => {
  it('S-1: isolates initial state from external mutations to the initialState object', () => {
    const initialState = { count: 1, name: 'rhino', extra: 'original' };
    const store = new Store(initialState);

    initialState.count = 999;
    initialState.name = 'mutated';
    initialState.extra = 'changed';

    expect(store.getState('count')).toBe(1);
    expect(store.getState('name')).toBe('rhino');
    expect(store.getState('extra')).toBe('original');
  });

  it('S-2: stores and returns falsy values accurately initially and after updates', () => {
    const store = new Store<{
      num: number;
      bool: boolean;
      str: string;
      nullable: string | null;
      undef: string | undefined;
    }>({
      num: 0,
      bool: false,
      str: '',
      nullable: null,
      undef: undefined,
    });

    expect(store.getState('num')).toBe(0);
    expect(store.getState('bool')).toBe(false);
    expect(store.getState('str')).toBe('');
    expect(store.getState('nullable')).toBeNull();
    expect(store.getState('undef')).toBeUndefined();

    const listeners = {
      num: vi.fn(),
      bool: vi.fn(),
      str: vi.fn(),
      nullable: vi.fn(),
      undef: vi.fn(),
    };

    store.subscribe('num', listeners.num);
    store.subscribe('bool', listeners.bool);
    store.subscribe('str', listeners.str);
    store.subscribe('nullable', listeners.nullable);
    store.subscribe('undef', listeners.undef);

    // Move to truthy values
    store.setState('num', 42);
    store.setState('bool', true);
    store.setState('str', 'hello');
    store.setState('nullable', 'present');
    store.setState('undef', 'defined');

    // Move back to falsy values
    store.setState('num', 0);
    store.setState('bool', false);
    store.setState('str', '');
    store.setState('nullable', null);
    store.setState('undef', undefined);

    expect(store.getState('num')).toBe(0);
    expect(store.getState('bool')).toBe(false);
    expect(store.getState('str')).toBe('');
    expect(store.getState('nullable')).toBeNull();
    expect(store.getState('undef')).toBeUndefined();

    expect(listeners.num).toHaveBeenCalledTimes(2);
    expect(listeners.bool).toHaveBeenCalledTimes(2);
    expect(listeners.str).toHaveBeenCalledTimes(2);
    expect(listeners.nullable).toHaveBeenCalledTimes(2);
    expect(listeners.undef).toHaveBeenCalledTimes(2);
  });

  it('S-3: supports direct updates and synchronous chained functional updates', () => {
    const store = new Store({ count: 0 });
    const listener = vi.fn();

    store.subscribe('count', listener);

    store.setState('count', 10);
    expect(store.getState('count')).toBe(10);
    expect(listener).toHaveBeenCalledTimes(1);

    listener.mockClear();

    store.setState('count', (p) => p + 1);
    store.setState('count', (p) => p + 1);
    store.setState('count', (p) => p + 1);

    expect(store.getState('count')).toBe(13);
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('S-4: uses Object.is equality guard for notifications', () => {
    const objRef = { nested: true };
    const store = new Store({
      num: 1,
      ref: objRef,
      nanVal: Number.NaN,
      zero: +0,
    });

    const numListener = vi.fn();
    const refListener = vi.fn();
    const nanListener = vi.fn();
    const zeroListener = vi.fn();

    store.subscribe('num', numListener);
    store.subscribe('ref', refListener);
    store.subscribe('nanVal', nanListener);
    store.subscribe('zero', zeroListener);

    // Same primitive, same reference, NaN -> NaN => 0 notifications
    store.setState('num', 1);
    store.setState('ref', objRef);
    store.setState('nanVal', Number.NaN);

    expect(numListener).toHaveBeenCalledTimes(0);
    expect(refListener).toHaveBeenCalledTimes(0);
    expect(nanListener).toHaveBeenCalledTimes(0);

    // +0 -> -0 => notifies
    store.setState('zero', -0);
    expect(zeroListener).toHaveBeenCalledTimes(1);
    expect(Object.is(store.getState('zero'), -0)).toBe(true);

    // -0 -> -0 => 0 notifications
    store.setState('zero', -0);
    expect(zeroListener).toHaveBeenCalledTimes(1);

    // -0 -> +0 => notifies
    store.setState('zero', +0);
    expect(zeroListener).toHaveBeenCalledTimes(2);
    expect(Object.is(store.getState('zero'), +0)).toBe(true);
  });

  it('S-5: supports storing and updating function-valued state like useState', () => {
    const initialFn = (x: number) => x + 1;
    const nextFn = (x: number) => x * 2;
    const store = new Store<{ fn: (x: number) => number }>({ fn: initialFn });
    const listener = vi.fn();

    store.subscribe('fn', listener);
    expect(store.getState('fn')).toBe(initialFn);

    store.setState('fn', () => nextFn);
    expect(store.getState('fn')).toBe(nextFn);
    expect(store.getState('fn')(5)).toBe(10);
    expect(listener).toHaveBeenCalledTimes(1);

    store.setState('fn', (prev: (x: number) => number) => (x: number) => prev(x) + 3);
    expect(store.getState('fn')(5)).toBe(13);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('S-6: isolates subscriptions across keys', () => {
    const store = new Store({ a: 1, b: 'initial' });
    const listenerA = vi.fn();
    const listenerB = vi.fn();

    store.subscribe('a', listenerA);
    store.subscribe('b', listenerB);

    store.setState('b', 'updated');

    expect(listenerA).toHaveBeenCalledTimes(0);
    expect(listenerB).toHaveBeenCalledTimes(1);
    expect(store.getState('a')).toBe(1);
    expect(store.getState('b')).toBe('updated');
  });

  it('S-7: handles unsubscribe cleanly and deletes empty listener Sets from internal Map', () => {
    const store = new Store({ a: 0, b: 0 });
    const internalListeners = ((store as unknown) as { listeners: Map<string, Set<() => void>> })
      .listeners;

    const listener1 = vi.fn();
    const listener2 = vi.fn();
    const listenerB = vi.fn();

    const unsub1 = store.subscribe('a', listener1);
    const unsub2 = store.subscribe('a', listener2);
    const unsubB = store.subscribe('b', listenerB);

    expect(internalListeners.has('a')).toBe(true);
    expect(internalListeners.get('a')?.size).toBe(2);

    // Unsubscribing one keeps the other active
    unsub1();
    // Double unsubscribe is a safe no-op
    unsub1();

    expect(internalListeners.has('a')).toBe(true);
    expect(internalListeners.get('a')?.size).toBe(1);

    store.setState('a', 1);
    expect(listener1).toHaveBeenCalledTimes(0);
    expect(listener2).toHaveBeenCalledTimes(1);
    expect(listenerB).toHaveBeenCalledTimes(0);

    // Unsubscribing last listener for 'a' removes key from Map while keeping 'b'
    unsub2();
    expect(internalListeners.has('a')).toBe(false);
    expect(internalListeners.has('b')).toBe(true);
    expect(internalListeners.size).toBe(1);

    // Unsubscribing last listener overall empties the Map
    unsubB();
    expect(internalListeners.has('b')).toBe(false);
    expect(internalListeners.size).toBe(0);

    // Subsequent updates with no listeners do not throw
    expect(() => store.setState('a', 2)).not.toThrow();
    expect(store.getState('a')).toBe(2);
    expect(listener2).toHaveBeenCalledTimes(1);
  });
});
