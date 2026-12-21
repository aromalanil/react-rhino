import * as React from 'react';
import { useState } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import createRhinoStore from '../index';
import { Store } from '../lib/Store';

describe('createRhinoStore', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('R-1: throws for non-plain-object initialState values', () => {
    class Foo {
      value = 1;
    }

    const invalidInputs: Array<[string, unknown]> = [
      ['null', null],
      ['undefined', undefined],
      ['array', []],
      ['number', 0],
      ['string', 'str'],
      ['boolean', true],
      ['symbol', Symbol('test')],
      ['Date', new Date()],
      ['Map', new Map()],
      ['Set', new Set()],
      ['class instance', new Foo()],
    ];

    invalidInputs.forEach(([label, value]) => {
      expect(
        () => createRhinoStore(value as Record<string, unknown>),
        `Expected ${label} to throw`,
      ).toThrowError('react-rhino: initialState must be a plain object');
    });
  });

  it('R-2: accepts empty object {} and null-prototype Object.create(null)', () => {
    expect(() => createRhinoStore({})).not.toThrow();

    const nullProtoState = Object.create(null) as { count: number };
    nullProtoState.count = 5;

    const { RhinoProvider, useRhinoState } = createRhinoStore(nullProtoState);

    const Consumer = () => {
      const [count, setCount] = useRhinoState('count');
      return (
        <button type='button' onClick={() => setCount((prev) => prev + 1)}>
          {`count:${count}`}
        </button>
      );
    };

    render(
      <RhinoProvider>
        <Consumer />
      </RhinoProvider>,
    );

    const button = screen.getByRole('button');
    expect(button.textContent).toBe('count:5');

    fireEvent.click(button);
    expect(button.textContent).toBe('count:6');
  });

  it('R-3: throws when any hook is used outside RhinoProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const { useRhinoValue, useSetRhinoState, useRhinoState } = createRhinoStore({ count: 0 });

    const ValueConsumer = () => {
      const value = useRhinoValue('count');
      return <div>{value}</div>;
    };

    const SetterConsumer = () => {
      const setValue = useSetRhinoState('count');
      return <button type='button' onClick={() => setValue(1)} />;
    };

    const StateConsumer = () => {
      const [value] = useRhinoState('count');
      return <div>{value}</div>;
    };

    expect(() => render(<ValueConsumer />)).toThrowError(
      'react-rhino: hooks must be used within a RhinoProvider',
    );
    expect(() => render(<SetterConsumer />)).toThrowError(
      'react-rhino: hooks must be used within a RhinoProvider',
    );
    expect(() => render(<StateConsumer />)).toThrowError(
      'react-rhino: hooks must be used within a RhinoProvider',
    );
  });

  it('R-4: useRhinoState and useRhinoValue render initial values and handle direct & functional updates', () => {
    const { RhinoProvider, useRhinoState, useRhinoValue } = createRhinoStore({
      count: 10,
      label: 'alpha',
    });

    const ReadOnly = () => {
      const count = useRhinoValue('count');
      const label = useRhinoValue('label');
      return (
        <div>
          <span data-testid='ro-count'>{count}</span>
          <span data-testid='ro-label'>{label}</span>
        </div>
      );
    };

    const Controls = () => {
      const [count, setCount] = useRhinoState('count');
      const [label, setLabel] = useRhinoState('label');

      return (
        <div>
          <span data-testid='rw-count'>{count}</span>
          <span data-testid='rw-label'>{label}</span>
          <button type='button' onClick={() => setCount(25)}>
            direct-count
          </button>
          <button
            type='button'
            onClick={() => {
              setCount((prev) => prev + 1);
              setCount((prev) => prev + 1);
              setCount((prev) => prev + 1);
            }}>
            triple-inc
          </button>
          <button type='button' onClick={() => setLabel('beta')}>
            set-label
          </button>
        </div>
      );
    };

    render(
      <RhinoProvider>
        <ReadOnly />
        <Controls />
      </RhinoProvider>,
    );

    expect(screen.getByTestId('ro-count').textContent).toBe('10');
    expect(screen.getByTestId('rw-count').textContent).toBe('10');
    expect(screen.getByTestId('ro-label').textContent).toBe('alpha');
    expect(screen.getByTestId('rw-label').textContent).toBe('alpha');

    fireEvent.click(screen.getByText('direct-count'));
    expect(screen.getByTestId('ro-count').textContent).toBe('25');
    expect(screen.getByTestId('rw-count').textContent).toBe('25');

    fireEvent.click(screen.getByText('triple-inc'));
    expect(screen.getByTestId('ro-count').textContent).toBe('28');
    expect(screen.getByTestId('rw-count').textContent).toBe('28');

    fireEvent.click(screen.getByText('set-label'));
    expect(screen.getByTestId('ro-label').textContent).toBe('beta');
    expect(screen.getByTestId('rw-label').textContent).toBe('beta');
  });

  it('R-5: useSetRhinoState renders exactly once across updates and returns a stable setter reference', () => {
    const { RhinoProvider, useRhinoValue, useSetRhinoState } = createRhinoStore({ count: 0 });
    let setterRenderCount = 0;
    const setterRefs: Array<React.Dispatch<React.SetStateAction<number>>> = [];

    const SetterOnly = () => {
      setterRenderCount += 1;
      const setCount = useSetRhinoState('count');
      setterRefs.push(setCount);
      return (
        <button type='button' onClick={() => setCount((prev) => prev + 1)}>
          inc
        </button>
      );
    };

    const Reader = () => {
      const count = useRhinoValue('count');
      return <span data-testid='count'>{count}</span>;
    };

    const Wrapper = () => {
      const [, forceUpdate] = useState(0);
      return (
        <RhinoProvider>
          <SetterOnly />
          <Reader />
          <button type='button' onClick={() => forceUpdate((n) => n + 1)}>
            rerender-wrapper
          </button>
        </RhinoProvider>
      );
    };

    render(<Wrapper />);

    expect(setterRenderCount).toBe(1);
    expect(screen.getByTestId('count').textContent).toBe('0');

    const incButton = screen.getByText('inc');
    fireEvent.click(incButton);
    fireEvent.click(incButton);
    fireEvent.click(incButton);

    expect(screen.getByTestId('count').textContent).toBe('3');
    expect(setterRenderCount).toBe(1);

    // Force a parent re-render to also verify setter reference stability across renders
    fireEvent.click(screen.getByText('rerender-wrapper'));
    expect(setterRenderCount).toBe(2);
    expect(setterRefs.length).toBe(2);
    expect(Object.is(setterRefs[0], setterRefs[1])).toBe(true);
  });

  it('R-6: prevents cross-key re-renders and re-renders multi-key consumers on either key update', () => {
    const { RhinoProvider, useRhinoValue, useSetRhinoState } = createRhinoStore({
      counter: 0,
      name: 'initial',
    });

    let counterRenders = 0;
    let nameRenders = 0;
    let multiRenders = 0;

    const CounterOnly = () => {
      counterRenders += 1;
      const counter = useRhinoValue('counter');
      return <span data-testid='counter'>{counter}</span>;
    };

    const NameOnly = () => {
      nameRenders += 1;
      const name = useRhinoValue('name');
      return <span data-testid='name'>{name}</span>;
    };

    const MultiConsumer = () => {
      multiRenders += 1;
      const counter = useRhinoValue('counter');
      const name = useRhinoValue('name');
      return <span data-testid='multi'>{`${counter}:${name}`}</span>;
    };

    const Controls = () => {
      const setCounter = useSetRhinoState('counter');
      const setName = useSetRhinoState('name');
      return (
        <div>
          <button type='button' onClick={() => setName('updated')}>
            update-name
          </button>
          <button type='button' onClick={() => setCounter((prev) => prev + 1)}>
            update-counter
          </button>
        </div>
      );
    };

    render(
      <RhinoProvider>
        <CounterOnly />
        <NameOnly />
        <MultiConsumer />
        <Controls />
      </RhinoProvider>,
    );

    expect(counterRenders).toBe(1);
    expect(nameRenders).toBe(1);
    expect(multiRenders).toBe(1);

    fireEvent.click(screen.getByText('update-name'));
    expect(counterRenders).toBe(1);
    expect(nameRenders).toBe(2);
    expect(multiRenders).toBe(2);
    expect(screen.getByTestId('multi').textContent).toBe('0:updated');

    fireEvent.click(screen.getByText('update-counter'));
    expect(counterRenders).toBe(2);
    expect(nameRenders).toBe(2);
    expect(multiRenders).toBe(3);
    expect(screen.getByTestId('multi').textContent).toBe('1:updated');
  });

  it('R-7: isolates multiple stores and sibling RhinoProvider trees', () => {
    const storeA = createRhinoStore({ count: 0 });
    const storeB = createRhinoStore({ count: 100 });

    const TreeCounter = ({ store, testId }: { store: typeof storeA; testId: string }) => {
      const [count, setCount] = store.useRhinoState('count');
      return (
        <div>
          <span data-testid={testId}>{count}</span>
          <button
            type='button'
            data-testid={`${testId}-btn`}
            onClick={() => setCount((prev) => prev + 1)}>
            inc
          </button>
        </div>
      );
    };

    render(
      <div>
        <storeA.RhinoProvider>
          <TreeCounter store={storeA} testId='a1' />
        </storeA.RhinoProvider>
        <storeA.RhinoProvider>
          <TreeCounter store={storeA} testId='a2' />
        </storeA.RhinoProvider>
        <storeB.RhinoProvider>
          <TreeCounter store={storeB} testId='b1' />
        </storeB.RhinoProvider>
      </div>,
    );

    expect(screen.getByTestId('a1').textContent).toBe('0');
    expect(screen.getByTestId('a2').textContent).toBe('0');
    expect(screen.getByTestId('b1').textContent).toBe('100');

    fireEvent.click(screen.getByTestId('a1-btn'));
    expect(screen.getByTestId('a1').textContent).toBe('1');
    expect(screen.getByTestId('a2').textContent).toBe('0');
    expect(screen.getByTestId('b1').textContent).toBe('100');

    fireEvent.click(screen.getByTestId('b1-btn'));
    expect(screen.getByTestId('a1').textContent).toBe('1');
    expect(screen.getByTestId('a2').textContent).toBe('0');
    expect(screen.getByTestId('b1').textContent).toBe('101');
  });

  it('R-8: dynamically switches subscribed key without retaining old key subscription', () => {
    const { RhinoProvider, useRhinoState, useSetRhinoState } = createRhinoStore({
      first: 'one',
      second: 'two',
    });

    let dynamicRenders = 0;

    const DynamicConsumer = ({ activeKey }: { activeKey: 'first' | 'second' }) => {
      dynamicRenders += 1;
      const [val, setVal] = useRhinoState(activeKey);
      return (
        <div>
          <span data-testid='dynamic-val'>{val}</span>
          <button type='button' onClick={() => setVal(`${activeKey}-updated`)}>
            update-current
          </button>
        </div>
      );
    };

    const ExternalSetters = () => {
      const setFirst = useSetRhinoState('first');
      const setSecond = useSetRhinoState('second');
      return (
        <div>
          <button type='button' onClick={() => setFirst('first-later')}>
            update-first
          </button>
          <button type='button' onClick={() => setSecond('second-later')}>
            update-second
          </button>
        </div>
      );
    };

    const { rerender } = render(
      <RhinoProvider>
        <DynamicConsumer activeKey='first' />
        <ExternalSetters />
      </RhinoProvider>,
    );

    expect(screen.getByTestId('dynamic-val').textContent).toBe('one');
    expect(dynamicRenders).toBe(1);

    // Switch key from 'first' to 'second'
    rerender(
      <RhinoProvider>
        <DynamicConsumer activeKey='second' />
        <ExternalSetters />
      </RhinoProvider>,
    );

    expect(screen.getByTestId('dynamic-val').textContent).toBe('two');
    const rendersAfterSwitch = dynamicRenders;

    // Updating old key ('first') must NOT re-render DynamicConsumer
    fireEvent.click(screen.getByText('update-first'));
    expect(dynamicRenders).toBe(rendersAfterSwitch);
    expect(screen.getByTestId('dynamic-val').textContent).toBe('two');

    // Updating current key via its setter updates only the new key
    fireEvent.click(screen.getByText('update-current'));
    expect(screen.getByTestId('dynamic-val').textContent).toBe('second-updated');
    expect(dynamicRenders).toBe(rendersAfterSwitch + 1);

    // External update on new key also triggers re-render
    fireEvent.click(screen.getByText('update-second'));
    expect(screen.getByTestId('dynamic-val').textContent).toBe('second-later');
    expect(dynamicRenders).toBe(rendersAfterSwitch + 2);
  });

  it('R-9: works cleanly under StrictMode, after unmount, and during SSR (renderToString)', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    // 1. StrictMode: no duplicate notifications / warnings on update
    let notifyCount = 0;
    const origSubscribe = Store.prototype.subscribe;
    const subscribeSpy = vi
      .spyOn(Store.prototype, 'subscribe')
      .mockImplementation(function (this: Store<Record<string, unknown>>, key, listener) {
        return origSubscribe.call(this, key, () => {
          notifyCount += 1;
          listener();
        });
      });

    const strictStore = createRhinoStore({ count: 0 });
    let capturedSetter: React.Dispatch<React.SetStateAction<number>> | null = null;
    const updaterCalls = vi.fn((prev: number) => prev + 1);

    const StrictConsumer = () => {
      const [count, setCount] = strictStore.useRhinoState('count');
      capturedSetter = setCount;
      return <span data-testid='strict-count'>{count}</span>;
    };

    const { unmount } = render(
      <React.StrictMode>
        <strictStore.RhinoProvider>
          <StrictConsumer />
        </strictStore.RhinoProvider>
      </React.StrictMode>,
    );

    expect(screen.getByTestId('strict-count').textContent).toBe('0');
    notifyCount = 0;

    act(() => {
      capturedSetter?.(updaterCalls);
    });

    expect(screen.getByTestId('strict-count').textContent).toBe('1');
    expect(updaterCalls).toHaveBeenCalledTimes(1);
    expect(notifyCount).toBe(1);
    expect(consoleErrorSpy).toHaveBeenCalledTimes(0);

    subscribeSpy.mockRestore();

    // 2. Post-unmount updates emit 0 warnings/errors
    unmount();

    expect(() => {
      act(() => {
        capturedSetter?.(42);
      });
    }).not.toThrow();
    expect(consoleErrorSpy).toHaveBeenCalledTimes(0);

    // 3. SSR: renderToString outputs initial state cleanly
    const ssrStore = createRhinoStore({ title: 'Hello Rhino', count: 7 });
    const SsrView = () => {
      const title = ssrStore.useRhinoValue('title');
      const count = ssrStore.useRhinoValue('count');
      return <div>{`${title}:${count}`}</div>;
    };

    const html = renderToString(
      <ssrStore.RhinoProvider>
        <SsrView />
      </ssrStore.RhinoProvider>,
    );

    expect(html).toContain('Hello Rhino:7');
    expect(consoleErrorSpy).toHaveBeenCalledTimes(0);
  });

  it('R-10: sets RhinoProvider.displayName to "RhinoProvider"', () => {
    const { RhinoProvider } = createRhinoStore({ count: 0 });
    expect(RhinoProvider.displayName).toBe('RhinoProvider');
  });

  it('RP-1: SPA zero-flash render displays pre-populated localStorage value on render #1', () => {
    window.localStorage.clear();
    window.localStorage.setItem('codeDarkMode', JSON.stringify(true));

    const { RhinoProvider, useRhinoValue } = createRhinoStore(
      { codeDarkMode: false },
      { persist: { codeDarkMode: true } },
    );

    let renderCount = 0;

    const Reader = () => {
      renderCount += 1;
      const codeDarkMode = useRhinoValue('codeDarkMode');
      return <span data-testid='dark-mode'>{String(codeDarkMode)}</span>;
    };

    render(
      <RhinoProvider>
        <Reader />
      </RhinoProvider>,
    );

    expect(renderCount).toBe(1);
    expect(screen.getByTestId('dark-mode').textContent).toBe('true');

    window.localStorage.clear();
  });

  it('RP-2: SSR renderToString outputs initialState and hydrateRoot syncs persisted value with 0 mismatch errors', () => {
    window.localStorage.clear();
    window.localStorage.setItem('theme', JSON.stringify('dark'));

    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const ssrStore = createRhinoStore({ theme: 'light' }, { persist: { theme: true } });

    const ThemeView = () => {
      const theme = ssrStore.useRhinoValue('theme');
      return <div data-testid='ssr-theme'>{theme}</div>;
    };

    const app = (
      <ssrStore.RhinoProvider>
        <ThemeView />
      </ssrStore.RhinoProvider>
    );

    const html = renderToString(app);
    expect(html).toContain('light');
    expect(html).not.toContain('dark');

    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.appendChild(container);

    let root: ReturnType<typeof hydrateRoot> | null = null;
    try {
      act(() => {
        root = hydrateRoot(container, app);
      });

      expect(consoleErrorSpy).toHaveBeenCalledTimes(0);
      expect(container.textContent).toBe('dark');
    } finally {
      if (root) {
        act(() => {
          root!.unmount();
        });
      }
      container.remove();
      window.localStorage.clear();
    }
  });

  it('RP-3: mounting a fresh RhinoProvider reads updated storage without re-importing the module', () => {
    window.localStorage.clear();
    window.localStorage.setItem('lang', JSON.stringify('en'));

    const { RhinoProvider, useRhinoValue } = createRhinoStore(
      { lang: 'default' },
      { persist: { lang: true } },
    );

    const LangView = () => {
      const lang = useRhinoValue('lang');
      return <span data-testid='lang'>{lang}</span>;
    };

    const first = render(
      <RhinoProvider>
        <LangView />
      </RhinoProvider>,
    );
    expect(screen.getByTestId('lang').textContent).toBe('en');
    first.unmount();

    window.localStorage.setItem('lang', JSON.stringify('fr'));

    const second = render(
      <RhinoProvider>
        <LangView />
      </RhinoProvider>,
    );
    expect(screen.getByTestId('lang').textContent).toBe('fr');
    second.unmount();

    window.localStorage.clear();
  });
});
