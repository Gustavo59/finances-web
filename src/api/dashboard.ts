import { apiClient } from "./client";
import type { BalanceProjection, BalanceSummary, Commitments, CommittedTotal } from "./types";

export const dashboardApi = {
  balance: async (accountId: string): Promise<BalanceSummary> =>
    (await apiClient.get("/dashboard/balance", { params: { account_id: accountId } })).data,
  projection: async (accountId: string, months = 6): Promise<BalanceProjection> =>
    (await apiClient.get("/dashboard/projection", { params: { account_id: accountId, months } }))
      .data,
  committedTotal: async (accountId: string): Promise<CommittedTotal> =>
    (await apiClient.get("/dashboard/committed-total", { params: { account_id: accountId } })).data,
  commitments: async (accountId: string): Promise<Commitments> =>
    (await apiClient.get("/dashboard/commitments", { params: { account_id: accountId } })).data,
};
