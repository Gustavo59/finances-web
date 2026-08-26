import { apiClient } from "./client";
import type {
  BalanceProjection,
  BalanceSummary,
  CashFlow,
  Commitments,
  CommittedTotal,
  ExpensesByCategory,
} from "./types";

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
  cashFlow: async (accountId: string): Promise<CashFlow> =>
    (await apiClient.get("/dashboard/cash-flow", { params: { account_id: accountId } })).data,
  expensesByCategory: async (accountId: string): Promise<ExpensesByCategory> =>
    (await apiClient.get("/dashboard/expenses-by-category", { params: { account_id: accountId } }))
      .data,
};
