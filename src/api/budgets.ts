import { apiClient } from "./client";
import type { Allocation, AllocationInput, BudgetsOverview, VerbaStatement } from "./types";

export const budgetsApi = {
  overview: async (): Promise<BudgetsOverview> => (await apiClient.get("/dashboard/budgets")).data,
  statement: async (accountId: string): Promise<VerbaStatement> =>
    (await apiClient.get("/dashboard/statement", { params: { account_id: accountId } })).data,
  allocations: async (): Promise<Allocation[]> => (await apiClient.get("/allocations")).data,
  /** Upsert by account + month. */
  setAllocation: async (input: AllocationInput): Promise<Allocation> =>
    (await apiClient.post("/allocations", input)).data,
  removeAllocation: async (id: string): Promise<void> => {
    await apiClient.delete(`/allocations/${id}`);
  },
};
