import { apiClient } from "./client";
import type { LedgerRecord, RecordInput } from "./types";

export interface ListRecordsParams {
  account_id?: string;
  category_id?: string;
  date_from?: string;
  date_to?: string;
  limit?: number;
}

export const recordsApi = {
  list: async (params: ListRecordsParams = {}): Promise<LedgerRecord[]> =>
    (await apiClient.get("/records", { params })).data,
  create: async (input: RecordInput): Promise<LedgerRecord> =>
    (await apiClient.post("/records", input)).data,
  update: async (id: string, input: Partial<RecordInput>): Promise<LedgerRecord> =>
    (await apiClient.patch(`/records/${id}`, input)).data,
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/records/${id}`);
  },
};
