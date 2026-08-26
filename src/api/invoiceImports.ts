import { apiClient } from "./client";
import type { InvoiceImportConfirmInput, InvoiceParseResponse, Transaction } from "./types";

export const invoiceImportsApi = {
  parse: async (file: File, bank: string): Promise<InvoiceParseResponse> => {
    const formData = new FormData();
    formData.append("file", file);
    return (
      await apiClient.post("/invoice-imports/parse", formData, {
        params: { bank },
        headers: { "Content-Type": "multipart/form-data" },
      })
    ).data;
  },
  confirm: async (payload: InvoiceImportConfirmInput): Promise<Transaction[]> =>
    (await apiClient.post("/invoice-imports/confirm", payload)).data,
};
