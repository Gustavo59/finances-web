import { apiClient } from "./client";
import type { InstallmentPurchase, InstallmentPurchaseInput } from "./types";

export const installmentsApi = {
  list: async (accountId?: string): Promise<InstallmentPurchase[]> =>
    (await apiClient.get("/installment-purchases", { params: { account_id: accountId } })).data,
  create: async (input: InstallmentPurchaseInput): Promise<InstallmentPurchase> =>
    (await apiClient.post("/installment-purchases", input)).data,
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/installment-purchases/${id}`);
  },
};
