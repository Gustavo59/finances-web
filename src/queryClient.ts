import { MutationCache, QueryClient } from "@tanstack/react-query";

export const queryClient: QueryClient = new QueryClient({
  mutationCache: new MutationCache({
    // One place for "what does this write change?": everything. Balances,
    // goals, limits and trips all derive from the same rows, only what is on
    // screen is refetched, and a write that failed halfway shows as it is.
    onSettled: () => {
      void queryClient.invalidateQueries();
    },
  }),
});
