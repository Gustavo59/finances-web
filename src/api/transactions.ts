import { apiClient } from "./client";
import type { PastNote, Transaction, TransactionInput } from "./types";

export interface ListTransactionsParams {
  account_id?: string;
  category_id?: string;
  date_from?: string;
  date_to?: string;
  limit?: number;
  trip_id?: string;
  limit_id?: string;
}

export const transactionsApi = {
  list: async (params: ListTransactionsParams = {}): Promise<Transaction[]> =>
    (await apiClient.get("/transactions", { params })).data,
  /** Every note used so far, newest first, as it was the last time. */
  notes: async (): Promise<PastNote[]> => (await apiClient.get("/transactions/notes")).data,
  create: async (input: TransactionInput): Promise<Transaction> =>
    (await apiClient.post("/transactions", input)).data,
  update: async (id: string, input: Partial<TransactionInput>): Promise<Transaction> =>
    (await apiClient.patch(`/transactions/${id}`, input)).data,
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/transactions/${id}`);
  },
};
