import { useMutation, useQueryClient } from "@tanstack/react-query";
import { accountsApi } from "../api/accounts";
import type { Account } from "../api/types";

/** Which verbas "Futuro" shows, kept on the server so that the phone shows the same. */
export function useFutureAccounts() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (changes: { id: string; in_future: boolean }[]) => {
      for (const { id, in_future } of changes) await accountsApi.update(id, { in_future });
    },
    // On the screen at once; every mutation that ends reads the lists again.
    onMutate: async (changes) => {
      await queryClient.cancelQueries({ queryKey: ["accounts"] });
      const to = new Map(changes.map((c) => [c.id, c.in_future]));
      queryClient.setQueryData<Account[]>(["accounts"], (list) =>
        list?.map((a) => ({ ...a, in_future: to.get(a.id) ?? a.in_future })),
      );
    },
  });
}
