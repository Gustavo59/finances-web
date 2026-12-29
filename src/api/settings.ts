import { apiClient } from "./client";

export interface AppSettings {
  /** From how much of a spending limit it is "near" it. */
  limit_warning_percent: number;
}

/** What it is until the user chooses. */
export const DEFAULT_LIMIT_WARNING = 80;

export const settingsApi = {
  get: async (): Promise<AppSettings> => (await apiClient.get("/settings")).data,
  update: async (change: Partial<AppSettings>): Promise<AppSettings> =>
    (await apiClient.patch("/settings", change)).data,
};
