import type { Recurrence } from "../api/types";

/** What it costs per month on average: a yearly bill counts 1/12, like the API's monthly_share. */
export const monthlyShare = (r: Recurrence) =>
  Math.round((Number(r.amount) * 100) / (r.interval_months || 1)) / 100;
