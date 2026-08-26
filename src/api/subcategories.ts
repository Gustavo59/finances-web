import { apiClient } from "./client";
import type { Subcategory, SubcategoryInput } from "./types";

export const subcategoriesApi = {
  list: async (categoryId?: string): Promise<Subcategory[]> =>
    (await apiClient.get("/subcategories", { params: { category_id: categoryId } })).data,
  create: async (input: SubcategoryInput): Promise<Subcategory> =>
    (await apiClient.post("/subcategories", input)).data,
  update: async (id: string, input: Partial<SubcategoryInput>): Promise<Subcategory> =>
    (await apiClient.patch(`/subcategories/${id}`, input)).data,
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/subcategories/${id}`);
  },
};
