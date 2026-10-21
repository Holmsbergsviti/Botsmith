import { QueryClient } from '@tanstack/react-query';

// One client for the whole app, so code outside React (the API layer, logout) can reach the cache
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});
