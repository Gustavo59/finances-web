export type TransactionDirection = "income" | "expense";

export interface Account {
  id: string;
  name: string;
  color: string;
  icon: string | null;
  /** Gets the salary minus every other account's budget (one account at most). */
  receives_remainder: boolean;
  /** Shown in "Futuro". */
  in_future: boolean;
  /** Estimated yield in percent a month, projection only (e.g. "0.800"). */
  monthly_yield: string | null;
  /** "budget": a verba in reais. "wallet": money kept apart (Revolut, Nomad), any currency, outside the verbas. */
  kind: AccountKind;
}

export type AccountKind = "budget" | "wallet";

/** `in_future` is only sent to change it: a new one is shown. */
export type AccountInput = Omit<Account, "id" | "in_future"> & { in_future?: boolean };

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string | null;
}

export type CategoryInput = Omit<Category, "id">;

/** A leaf under a Category (e.g. "Mangás" under "Hobby") — what a
 * transaction actually categorizes against when the bare Category isn't
 * specific enough. Color always comes from the parent Category; only the
 * icon is its own. */
export interface Subcategory {
  id: string;
  category_id: string;
  name: string;
  icon: string | null;
}

export type SubcategoryInput = Omit<Subcategory, "id">;

export interface Transaction {
  id: string;
  account_id: string;
  category_id: string | null;
  subcategory_id: string | null;
  direction: TransactionDirection;
  /** Money back from a purchase: an income that takes from the spending (category, limit, cash flow). */
  refund: boolean;
  amount: string;
  date: string;
  note: string | null;
  installment_purchase_id: string | null;
  installment_number: number | null;
  /** Set on both legs of a transfer between accounts (edit/delete via /transfers). */
  transfer_id: string | null;
  /** Launched by a recurring bill/income (still a plain, editable transaction). */
  recurrence_id: string | null;
  /** Tagged with a goal of its account: the flow belongs to that goal alone. */
  goal_id: string | null;
  /** Counts against this spending limit of its account (e.g. Desejos). */
  limit_id: string | null;
  /** Part of this trip. */
  trip_id: string | null;
  /** ISO code of `amount` — always BRL in a verba. */
  currency: string;
  /** When it was saved (orders a day's transactions). */
  created_at?: string | null;
}

export interface TransactionInput {
  account_id: string;
  category_id?: string | null;
  subcategory_id?: string | null;
  goal_id?: string | null;
  limit_id?: string | null;
  trip_id?: string | null;
  currency?: string;
  direction: TransactionDirection;
  refund?: boolean;
  amount: string;
  date: string;
  note?: string | null;
}

export interface InstallmentPurchase {
  id: string;
  account_id: string;
  category_id: string | null;
  subcategory_id: string | null;
  goal_id: string | null;
  description: string;
  total_amount: string;
  installment_count: number;
  first_due_date: string;
  note: string | null;
  /** Paid off early on this day (the installments still due moved to it). */
  settled_on: string | null;
  limit_id: string | null;
  trip_id: string | null;
  transactions: Transaction[];
}

export interface InstallmentPurchaseInput {
  account_id: string;
  category_id?: string | null;
  subcategory_id?: string | null;
  goal_id?: string | null;
  limit_id?: string | null;
  trip_id?: string | null;
  description: string;
  total_amount: string;
  installment_count: number;
  first_due_date: string;
  note?: string | null;
}

export interface MonthProjection {
  month: string;
  balance: string;
  /** The balance minus every expense still due after that month. */
  balance_with_debt: string;
}

export interface Commitments {
  /** null: every verba. */
  account_id: string | null;
  items: Transaction[];
}

export interface CashFlow {
  /** null: every verba. */
  account_id: string | null;
  income: string;
  expense: string;
}

export interface CategoryExpense {
  category_id: string;
  name: string;
  color: string;
  total: string;
  /** Comparing: the average of the months before, up to the same day. */
  average: string | null;
}

export interface ExpensesByCategory {
  /** null: every verba. */
  account_id: string | null;
  items: CategoryExpense[];
  /** Comparing: how many months the averages cover (0: no history) and the day they stop at (null: whole months). */
  compared_months: number;
  compared_to_day: number | null;
}

export interface ParsedTransaction {
  date: string;
  description: string;
  amount: string;
}

/** What an imported row is filed under. */
export interface InvoiceRowTags {
  category_id: string | null;
  subcategory_id: string | null;
  limit_id: string | null;
}

/** A row of the preview, with the category and limit of the last similar purchase. */
export interface InvoiceRow extends ParsedTransaction, InvoiceRowTags {
  /** The expense it already is in the ledger, if any. */
  already_launched: { id: string; account_id: string; date: string; note: string | null } | null;
  /** The note of the purchase the tags came from. */
  similar_to: string | null;
}

export interface InvoiceParseResponse {
  bank: string;
  transactions: InvoiceRow[];
}

export interface InvoiceImportConfirmInput {
  account_id: string;
  transactions: (ParsedTransaction & InvoiceRowTags)[];
}

/** A note used before and what went with it the last time. */
export interface PastNote {
  note: string;
  direction: TransactionDirection;
  date: string;
  uses: number;
  account_id: string;
  category_id: string | null;
  subcategory_id: string | null;
  limit_id: string | null;
}

/** An account's monthly budget from `start_month` (YYYY-MM-01) on, until a later one replaces it. */
export interface Allocation {
  id: string;
  account_id: string;
  start_month: string;
  amount: string;
}

export type AllocationInput = Omit<Allocation, "id">;

/** positive: not negative now nor ahead; recovers: >= 0 for good from `month` (YYYY-MM); never: nothing allocated to pay it off. */
export interface Recovery {
  status: "positive" | "recovers" | "never";
  month: string | null;
}

export interface Budget {
  account_id: string;
  monthly_amount: string;
  balance: string;
  committed: string;
  /** "Depois de pagar tudo": balance minus every future expense. */
  balance_with_debt: string;
  /** Net of the recurring bills/income active this month (negative: bills). */
  recurring_monthly: string;
  recovery: Recovery;
  recovery_with_debt: Recovery;
}

export interface BudgetsOverview {
  monthly_salary: string | null;
  allocated: string;
  unallocated: string | null;
  budgets: Budget[];
}

export interface StatementMonth {
  month: string;
  allocation: string;
  income: string;
  spending: string;
  /** Net: what came in minus what went out. */
  transfers: string;
  result: string;
  /** At the month's end. */
  balance: string;
}

/** balance = allocation + income - spending + transfers, up to today. */
export interface VerbaStatement extends Omit<StatementMonth, "month" | "result"> {
  account_id: string;
  /** The month it went below zero to stay (YYYY-MM); null when it isn't negative. */
  negative_since: string | null;
  months: StatementMonth[];
  /** The largest expenses since that month. */
  largest: Transaction[];
}

/** Money moved between accounts (budgets): an expense on the source and an income on the destination. */
export interface Transfer {
  id: string;
  from_account_id: string;
  to_account_id: string;
  /** What leaves, in from_currency (fee included). */
  amount: string;
  from_currency: string;
  /** What arrives, in to_currency (= amount when it is the same currency). */
  to_amount: string;
  to_currency: string;
  /** Fee the provider showed, in from_currency — already inside amount. */
  fee: string | null;
  date: string;
  note: string | null;
  transactions: Transaction[];
}

export type TransferInput = Omit<
  Transfer,
  "id" | "transactions" | "from_currency" | "to_currency" | "to_amount" | "fee"
> & {
  from_currency?: string;
  to_currency?: string;
  to_amount?: string | null;
  fee?: string | null;
};

/** A bill (or income) launched as a transaction on `day_of_month` of every month, start..end (YYYY-MM-01). */
export interface Recurrence {
  id: string;
  account_id: string;
  category_id: string | null;
  subcategory_id: string | null;
  direction: TransactionDirection;
  description: string;
  amount: string;
  day_of_month: number;
  start_month: string;
  end_month: string | null;
  launched_through: string | null;
  /** 1: every month; 12: every year, in start_month's month (an annual plan). */
  interval_months: number;
  next_date: string | null;
}

export type RecurrenceInput = Omit<Recurrence, "id" | "launched_through" | "next_date">;

/** A savings goal inside an account: `share_percent` of it plus what is tagged with it. */
export interface Goal {
  id: string;
  account_id: string;
  name: string;
  icon: string | null;
  target_amount: string;
  target_date: string | null;
  share_percent: string;
}

export type GoalInput = Omit<Goal, "id">;

export interface GoalProgress {
  goal_id: string;
  saved: string;
  /** 0..1 (and past 1 once reached). */
  progress: string;
  forecast: "reached" | "reaches" | "never";
  forecast_month: string | null;
  monthly_pace: string;
  /** With a target date: the monthly amount needed to get there. */
  required_monthly: string | null;
  on_track: boolean | null;
}

export interface AccountGoals {
  account_id: string;
  balance: string;
  free_share: string;
  free_amount: string;
  goals: GoalProgress[];
}

/** The net salary from `start_month` (YYYY-MM-01) on; a month's salary funds the next month's budgets. */
export interface Salary {
  id: string;
  start_month: string;
  amount: string;
}

/** A planned future expense/income (projection only, never debt); `yearly` repeats it every year. */
export interface PlannedItem {
  id: string;
  account_id: string;
  direction: TransactionDirection;
  description: string;
  amount: string;
  date: string;
  yearly: boolean;
  confirmed_through: string | null;
  /** Next occurrence not confirmed yet (a yearly one moves on a year once confirmed; null once a one-off happened). */
  next_date: string | null;
}

export type PlannedItemInput = Omit<PlannedItem, "id" | "confirmed_through" | "next_date">;

export interface FuturePlanned {
  planned_id: string;
  description: string;
  date: string;
  /** Signed: positive income, negative expense. */
  amount: string;
}

export interface FutureAccountMonth {
  account_id: string;
  balance: string;
  balance_with_debt: string;
  allocation: string;
  yield_amount: string;
  /** Net of transactions and recurring bills/income in the month. */
  flows: string;
  /** Spending expected by the account's limits (negative). */
  limits: string;
  planned: FuturePlanned[];
}

export interface FutureMonth {
  month: string;
  salary: string | null;
  total_balance: string;
  accounts: FutureAccountMonth[];
}

/** A monthly ceiling for one kind of spending in a verba (e.g. Desejos); expected spending in the projection. */
export interface SpendingLimit {
  id: string;
  account_id: string;
  name: string;
  monthly_amount: string;
}

export interface LimitUsage {
  limit_id: string;
  month: string;
  spent: string;
  monthly_amount: string;
  left: string;
  percent: string;
  /** This month only: days left, today included, and what each can still take. */
  days_left: number | null;
  per_day: string | null;
  status: "ok" | "near" | "over";
}

export interface Trip {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  note: string | null;
}

export type TripInput = Omit<Trip, "id">;

export interface TripSummary {
  trip_id: string;
  /** Reais spent, net of reimbursements. */
  total: string;
  by_currency: { currency: string; spent: string; value: string }[];
  by_category: { category_id: string | null; value: string }[];
  /** Transaction id -> its value in reais (signed). */
  values: Record<string, string>;
}

export interface WalletCurrency {
  currency: string;
  balance: string;
  /** What those units cost in reais (average cost). */
  cost: string;
  bought_cost: string;
  bought_units: string;
  fees: string;
}

export interface WalletBalance {
  account_id: string;
  currencies: WalletCurrency[];
  cost: string;
}
