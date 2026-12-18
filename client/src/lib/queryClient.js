import { QueryClient } from '@tanstack/react-query';

// Retrying a 400/401/404 can't help; retry only network failures and 5xx.
function shouldRetry(failureCount, error) {
  const status = error?.status ?? 0;
  if (status && status < 500) return false;
  return failureCount < 2;
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: shouldRetry,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

export const queryClient = createQueryClient();
