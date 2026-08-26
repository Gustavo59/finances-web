import { apiClient } from "./client";
import type { Category, CategoryInput } from "./types";

export const categoriesApi = {
  list: async (): Promise<Category[]> => (await apiClient.get("/categories")).data,
  create: async (input: CategoryInput): Promise<Category> =>
    (await apiClient.post("/categories", input)).data,
  update: async (id: string, input: Partial<CategoryInput>): Promise<Category> =>
    (await apiClient.patch(`/categories/${id}`, input)).data,
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/categories/${id}`);
  },
};
