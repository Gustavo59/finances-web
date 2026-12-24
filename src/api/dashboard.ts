import { apiClient } from "./client";
import type { CashFlow, Commitments, ExpensesByCategory } from "./types";

export const dashboardApi = {
  commitments: async (accountId: string | null): Promise<Commitments> =>
    (
      await apiClient.get("/dashboard/commitments", {
        params: { account_id: accountId ?? undefined },
      })
    ).data,
  cashFlow: async (
    accountId: string | null,
    dateFrom?: string,
    dateTo?: string,
  ): Promise<CashFlow> =>
    (
      await apiClient.get("/dashboard/cash-flow", {
        params: { account_id: accountId ?? undefined, date_from: dateFrom, date_to: dateTo },
      })
    ).data,
  expensesByCategory: async (
    accountId: string | null,
    dateFrom?: string,
    dateTo?: string,
    /** Each category beside its average over the 3 months before (whole months only). */
    compare = false,
  ): Promise<ExpensesByCategory> =>
    (
      await apiClient.get("/dashboard/expenses-by-category", {
        params: {
          account_id: accountId ?? undefined,
          date_from: dateFrom,
          date_to: dateTo,
          compare: compare || undefined,
        },
      })
    ).data,
};
