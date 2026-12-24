import { apiClient } from "./client";
import type { InstallmentPurchase, InstallmentPurchaseInput } from "./types";

export const installmentsApi = {
  list: async (accountId?: string): Promise<InstallmentPurchase[]> =>
    (await apiClient.get("/installment-purchases", { params: { account_id: accountId } })).data,
  create: async (input: InstallmentPurchaseInput): Promise<InstallmentPurchase> =>
    (await apiClient.post("/installment-purchases", input)).data,
  /** Fix a purchase (its verba too): its installments are rewritten to match. */
  update: async (
    id: string,
    input: Partial<InstallmentPurchaseInput>,
  ): Promise<InstallmentPurchase> =>
    (await apiClient.patch(`/installment-purchases/${id}`, input)).data,
  /** Pay off what is left today: the installments still due move to today. */
  settle: async (id: string): Promise<InstallmentPurchase> =>
    (await apiClient.post(`/installment-purchases/${id}/settle`)).data,
  /** Undo a settle: the installments go back to their original dates. */
  unsettle: async (id: string): Promise<InstallmentPurchase> =>
    (await apiClient.delete(`/installment-purchases/${id}/settle`)).data,
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/installment-purchases/${id}`);
  },
};
