import { QueryClient } from '@tanstack/react-query';

import { toAppError } from './errors';

/** Retry only failures that may pass on a second try (network, unknown). */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  const { code } = toAppError(error);
  return failureCount < 2 && (code === 'network' || code === 'unknown');
}

// One cache for the app. Cleared on sign-out so the next person on the
// phone never sees the previous person's data.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: shouldRetry, staleTime: 30_000 },
    mutations: { retry: false },
  },
});
