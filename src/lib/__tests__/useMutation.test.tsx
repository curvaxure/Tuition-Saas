import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { callKey, useMutation } from '../useMutation';

function deferred() {
  let resolve: (value: string) => void = () => undefined;
  let reject: (error: Error) => void = () => undefined;
  const promise = new Promise<string>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function setup(run: (input: { name: string }) => Promise<string>) {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useMutation({ mutationFn: run }), { wrapper });
}

// TanStack tells observers on a timer; let it run inside act.
const flush = () => act(() => new Promise<void>((done) => setTimeout(done, 0)));

describe('useMutation (double-press guard)', () => {
  afterEach(flush);

  it('ignores a second mutate with the same values while the first runs', async () => {
    const call = deferred();
    const run = jest.fn(() => call.promise);
    const onSuccess = jest.fn();
    const { result } = await setup(run);

    await act(async () => {
      result.current.mutate({ name: 'Room 1' }, { onSuccess });
      result.current.mutate({ name: 'Room 1' }, { onSuccess });
    });
    expect(run).toHaveBeenCalledTimes(1);

    await act(async () => call.resolve('ok'));
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it('runs again once the first call has finished, also after an error', async () => {
    const first = deferred();
    const run = jest.fn(() => first.promise);
    const { result } = await setup(run);

    await act(async () => {
      result.current.mutate({ name: 'A' });
    });
    await act(async () => first.reject(new Error('boom')));
    run.mockResolvedValueOnce('ok');
    await act(async () => {
      result.current.mutate({ name: 'A' });
    });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('lets calls with different values run side by side (two rows)', async () => {
    const run = jest.fn(() => deferred().promise);
    const { result } = await setup(run);

    await act(async () => {
      result.current.mutate({ name: 'A' });
      result.current.mutate({ name: 'B' });
    });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('gives a repeat mutateAsync a promise that never settles', async () => {
    const call = deferred();
    const run = jest.fn(() => call.promise);
    const { result } = await setup(run);
    const after = jest.fn();

    await act(async () => {
      void result.current.mutateAsync({ name: 'A' }).then(after);
      void result.current.mutateAsync({ name: 'A' }).then(after, after);
    });
    await act(async () => call.resolve('ok'));
    expect(run).toHaveBeenCalledTimes(1);
    expect(after).toHaveBeenCalledTimes(1);
  });
});

describe('callKey', () => {
  it('ignores key order and keeps different values apart', () => {
    expect(callKey({ a: 1, b: { c: 2, d: 3 } })).toBe(callKey({ b: { d: 3, c: 2 }, a: 1 }));
    expect(callKey({ a: 1 })).not.toBe(callKey({ a: 2 }));
    expect(callKey(undefined)).toBe(callKey(undefined));
  });

  it('falls back to one shared key for a cycle', () => {
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(callKey(loop)).toBe('*');
  });
});
