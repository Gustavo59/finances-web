import { apiClient } from "./client";
import type { Allocation, AllocationInput, AppSettings, BudgetsOverview } from "./types";

export const budgetsApi = {
  overview: async (): Promise<BudgetsOverview> => (await apiClient.get("/dashboard/budgets")).data,
  allocations: async (): Promise<Allocation[]> => (await apiClient.get("/allocations")).data,
  /** Upsert by account + month. */
  setAllocation: async (input: AllocationInput): Promise<Allocation> =>
    (await apiClient.post("/allocations", input)).data,
  removeAllocation: async (id: string): Promise<void> => {
    await apiClient.delete(`/allocations/${id}`);
  },
  settings: async (): Promise<AppSettings> => (await apiClient.get("/settings")).data,
  updateSettings: async (input: Partial<AppSettings>): Promise<AppSettings> =>
    (await apiClient.patch("/settings", input)).data,
};
