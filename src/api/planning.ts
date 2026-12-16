import { apiClient } from "./client";
import type { FutureMonth, PlannedItem, PlannedItemInput, Salary, Transaction } from "./types";

export const planningApi = {
  future: async (months: number): Promise<FutureMonth[]> =>
    (await apiClient.get("/dashboard/future", { params: { months } })).data.months,
  salaries: async (): Promise<Salary[]> => (await apiClient.get("/salaries")).data,
  /** Upsert by month. */
  setSalary: async (startMonth: string, amount: string): Promise<Salary> =>
    (await apiClient.post("/salaries", { start_month: startMonth, amount })).data,
  removeSalary: async (id: string): Promise<void> => {
    await apiClient.delete(`/salaries/${id}`);
  },
  planned: async (): Promise<PlannedItem[]> => (await apiClient.get("/planned-items")).data,
  createPlanned: async (input: PlannedItemInput): Promise<PlannedItem> =>
    (await apiClient.post("/planned-items", input)).data,
  updatePlanned: async (
    id: string,
    input: Partial<Omit<PlannedItemInput, "account_id">>,
  ): Promise<PlannedItem> => (await apiClient.patch(`/planned-items/${id}`, input)).data,
  removePlanned: async (id: string): Promise<void> => {
    await apiClient.delete(`/planned-items/${id}`);
  },
  /** It happened: creates the real transaction (amount/date default to the plan's). */
  confirmPlanned: async (
    id: string,
    input: { date?: string; amount?: string } = {},
  ): Promise<Transaction> => (await apiClient.post(`/planned-items/${id}/confirm`, input)).data,
};
