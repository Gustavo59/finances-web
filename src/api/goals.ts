import { apiClient } from "./client";
import type { AccountGoals, Goal, GoalInput } from "./types";

export const goalsApi = {
  list: async (): Promise<Goal[]> => (await apiClient.get("/goals")).data,
  progress: async (): Promise<AccountGoals[]> => (await apiClient.get("/dashboard/goals")).data,
  create: async (input: GoalInput): Promise<Goal> => (await apiClient.post("/goals", input)).data,
  /** The account can't change. */
  update: async (id: string, input: Partial<Omit<GoalInput, "account_id">>): Promise<Goal> =>
    (await apiClient.patch(`/goals/${id}`, input)).data,
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/goals/${id}`);
  },
};
