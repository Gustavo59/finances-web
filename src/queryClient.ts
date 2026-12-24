import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { message } from "antd";
import { errorText } from "./api/errors";

export const queryClient: QueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Going back and forth between pages reuses what was just loaded; any
      // write refreshes everything (below) and coming back to the window
      // refetches what is older than this.
      staleTime: 30_000,
      // Nothing to show at all: the ErrorBoundary around the page says so. With
      // older data on screen it stays, and the toast below says it is old.
      throwOnError: (_error, query) => query.state.data === undefined,
      // The API runs on this computer: it answers without internet too.
      networkMode: "always",
    },
    mutations: { networkMode: "always" },
  },
  queryCache: new QueryCache({
    onError: (error) =>
      message.error({
        key: "query-error",
        content: `Não foi possível atualizar os dados. ${errorText(error)}`,
      }),
  }),
  mutationCache: new MutationCache({
    // A failed save never goes unnoticed; a mutation with its own onError says it itself.
    onError: (error, _variables, _onMutateResult, mutation) => {
      if (!mutation.options.onError)
        message.error(`Não foi possível concluir. ${errorText(error)}`);
    },
    // One place for "what does this write change?": everything. Balances,
    // goals, limits and trips all derive from the same rows, only what is on
    // screen is refetched, and a write that failed halfway shows as it is.
    onSettled: () => {
      void queryClient.invalidateQueries();
    },
  }),
});
