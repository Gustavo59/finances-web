import dayjs from "dayjs";
import type { Allocation, Recovery } from "../api/types";

/** "2027-02" → "fev/27" */
export function formatMonth(month: string): string {
  return dayjs(`${month.slice(0, 7)}-01`).format("MMM/YY");
}

/** The amount that lands in `month` (YYYY-MM-01): the latest allocation started by then, else 0. */
export function allocationFor(allocations: Allocation[], accountId: string, month: string): number {
  let amount = 0;
  for (const a of allocations
    .filter((x) => x.account_id === accountId)
    .sort((x, y) => x.start_month.localeCompare(y.start_month))) {
    if (a.start_month <= month) amount = Number(a.amount);
  }
  return amount;
}

/** Short text for a table cell: "fev/27", "—" when it stays positive, "sem previsão". */
export function recoveryText(recovery: Recovery): string {
  if (recovery.status === "positive") return "—";
  if (recovery.status === "never") return "sem previsão";
  return formatMonth(recovery.month!);
}
