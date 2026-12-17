import { apiClient } from "./client";
import type { Transfer, TransferInput } from "./types";

export const transfersApi = {
  list: async (): Promise<Transfer[]> => (await apiClient.get("/transfers")).data,
  create: async (input: TransferInput): Promise<Transfer> =>
    (await apiClient.post("/transfers", input)).data,
  /** The accounts can't change. */
  update: async (
    id: string,
    input: Partial<Pick<TransferInput, "amount" | "to_amount" | "fee" | "date" | "note">>,
  ): Promise<Transfer> => (await apiClient.patch(`/transfers/${id}`, input)).data,
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/transfers/${id}`);
  },
};
