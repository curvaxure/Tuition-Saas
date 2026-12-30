import {
  useMutation as useTanstackMutation,
  type DefaultError,
  type MutateOptions,
  type QueryClient,
  type UseMutationOptions,
  type UseMutationResult,
} from '@tanstack/react-query';
import { useCallback, useRef } from 'react';

/**
 * TanStack's `useMutation`, except that a call made while the same call is
 * still running is ignored. Two quick presses of Save used to save twice
 * (announcements, teacher leave) or answer the second press with a false
 * "already exists" (Add room, 2026-12-30): the button turns busy only after
 * the form's async validation and the next render, so both presses got
 * through. The guard sits here, under every form and button, so no screen
 * has to remember it.
 *
 * "The same call" means the same variables, so one list can still run its
 * action on two different rows at once. An ignored `mutate` does nothing;
 * an ignored `mutateAsync` returns a promise that never settles, so the
 * second press runs none of its follow-ups (toast, close) twice. The first
 * call's callbacks and result are untouched.
 *
 * Every feature imports `useMutation` from here (ESLint refuses the
 * TanStack import elsewhere).
 */
export function useMutation<
  TData = unknown,
  TError = DefaultError,
  TVariables = void,
  TOnMutateResult = unknown,
>(
  options: UseMutationOptions<TData, TError, TVariables, TOnMutateResult>,
  queryClient?: QueryClient,
): UseMutationResult<TData, TError, TVariables, TOnMutateResult> {
  const result = useTanstackMutation(options, queryClient);
  const running = useRef(new Set<string>());
  const run = result.mutateAsync;

  const mutateAsync = useCallback(
    (
      variables: TVariables,
      mutateOptions?: MutateOptions<TData, TError, TVariables, TOnMutateResult>,
    ): Promise<TData> => {
      const key = callKey(variables);
      if (running.current.has(key)) return new Promise<TData>(() => undefined);
      running.current.add(key);
      const done = () => running.current.delete(key);
      const promise = run(variables, mutateOptions);
      promise.then(done, done);
      return promise;
    },
    [run],
  );

  const mutate = useCallback(
    (
      variables: TVariables,
      mutateOptions?: MutateOptions<TData, TError, TVariables, TOnMutateResult>,
    ) => {
      mutateAsync(variables, mutateOptions).catch(() => undefined);
    },
    [mutateAsync],
  );

  return { ...result, mutate, mutateAsync } as UseMutationResult<
    TData,
    TError,
    TVariables,
    TOnMutateResult
  >;
}

/**
 * A stable text for a call's variables (object keys sorted), so two presses
 * with the same form values match. Variables that cannot be written as JSON
 * (a cycle) all share one key: one such call at a time.
 */
export function callKey(variables: unknown): string {
  try {
    return JSON.stringify(variables ?? null, (_key, value: unknown) => {
      if (typeof Blob !== 'undefined' && value instanceof Blob) {
        const name = 'name' in value ? String((value as { name: unknown }).name) : '';
        return `blob:${name}:${value.size}:${value.type}`;
      }
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        const source = value as Record<string, unknown>;
        return Object.fromEntries(
          Object.keys(source)
            .sort()
            .map((key) => [key, source[key]]),
        );
      }
      return value;
    });
  } catch {
    return '*';
  }
}
