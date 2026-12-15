import { apiClient } from "./client";
import type { Recurrence, RecurrenceInput } from "./types";

export const recurrencesApi = {
  list: async (): Promise<Recurrence[]> => (await apiClient.get("/recurrences")).data,
  create: async (input: RecurrenceInput): Promise<Recurrence> =>
    (await apiClient.post("/recurrences", input)).data,
  /** The account can't change; changes apply to occurrences not launched yet. */
  update: async (
    id: string,
    input: Partial<Omit<RecurrenceInput, "account_id">>,
  ): Promise<Recurrence> => (await apiClient.patch(`/recurrences/${id}`, input)).data,
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/recurrences/${id}`);
  },
};
