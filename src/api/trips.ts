import { apiClient } from "./client";
import type { Trip, TripInput, TripSummary, WalletBalance } from "./types";

export const tripsApi = {
  list: async (): Promise<Trip[]> => (await apiClient.get("/trips")).data,
  create: async (input: TripInput): Promise<Trip> => (await apiClient.post("/trips", input)).data,
  update: async (id: string, input: Partial<TripInput>): Promise<Trip> =>
    (await apiClient.patch(`/trips/${id}`, input)).data,
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/trips/${id}`);
  },
  summary: async (id: string): Promise<TripSummary> =>
    (await apiClient.get(`/trips/${id}/summary`)).data,
};

export const walletsApi = {
  balances: async (): Promise<WalletBalance[]> => (await apiClient.get("/dashboard/wallets")).data,
};
