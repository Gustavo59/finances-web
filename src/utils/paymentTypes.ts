import type { PaymentType } from "../api/types";

export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  cash: "Dinheiro",
  debit_card: "Débito",
  credit_card: "Crédito",
  pix: "Pix",
  transfer: "Transferência",
  other: "Outro",
};
