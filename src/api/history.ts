import { apiClient } from "./client";
import type { HistoryEntry, HistoryImport, ParsedHistoryEntry } from "./types";

export const historyApi = {
  sources: async (): Promise<Record<string, string>> =>
    (await apiClient.get("/history/sources")).data,
  /** Preview only: nothing is saved. `account` is needed for an invoice source. */
  parse: async (
    file: File,
    source: string,
    account?: string,
  ): Promise<{ entries: ParsedHistoryEntry[]; warnings: string[] }> => {
    const formData = new FormData();
    formData.append("file", file);
    return (
      await apiClient.post("/history/parse", formData, {
        params: { source, account },
        headers: { "Content-Type": "multipart/form-data" },
      })
    ).data;
  },
  imports: async (): Promise<HistoryImport[]> => (await apiClient.get("/history/imports")).data,
  createImport: async (input: {
    source: string;
    label: string;
    file_name?: string;
    entries: ParsedHistoryEntry[];
  }): Promise<HistoryImport> => (await apiClient.post("/history/imports", input)).data,
  removeImport: async (id: string): Promise<void> => {
    await apiClient.delete(`/history/imports/${id}`);
  },
  entries: async (): Promise<HistoryEntry[]> => (await apiClient.get("/history/entries")).data,
};
