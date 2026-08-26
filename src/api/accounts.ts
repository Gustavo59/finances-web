import { apiClient } from "./client";
import type { Account, AccountInput } from "./types";

export const accountsApi = {
  list: async (): Promise<Account[]> => (await apiClient.get("/accounts")).data,
  create: async (input: AccountInput): Promise<Account> =>
    (await apiClient.post("/accounts", input)).data,
  update: async (id: string, input: Partial<AccountInput>): Promise<Account> =>
    (await apiClient.patch(`/accounts/${id}`, input)).data,
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/accounts/${id}`);
  },
};
