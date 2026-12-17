import { apiClient } from "./client";
import type { LimitUsage, SpendingLimit } from "./types";

export const limitsApi = {
  list: async (): Promise<SpendingLimit[]> => (await apiClient.get("/limits")).data,
  create: async (input: Omit<SpendingLimit, "id">): Promise<SpendingLimit> =>
    (await apiClient.post("/limits", input)).data,
  update: async (
    id: string,
    input: Partial<Pick<SpendingLimit, "name" | "monthly_amount">>,
  ): Promise<SpendingLimit> => (await apiClient.patch(`/limits/${id}`, input)).data,
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/limits/${id}`);
  },
  /** Spent / left of each limit in a month ("YYYY-MM", default this one). */
  usage: async (month?: string): Promise<LimitUsage[]> =>
    (await apiClient.get("/dashboard/limits", { params: { month } })).data,
};
