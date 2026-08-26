export type RecordDirection = "income" | "expense";

export type PaymentType = "cash" | "debit_card" | "credit_card" | "pix" | "transfer" | "other";

export interface Account {
  id: string;
  name: string;
  color: string;
  icon: string | null;
}

export type AccountInput = Omit<Account, "id">;

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string | null;
}

export type CategoryInput = Omit<Category, "id">;

/** A leaf under a Category (e.g. "Mangás" under "Hobby") — what a record
 * actually categorizes against when the bare Category isn't specific
 * enough. Color always comes from the parent Category; only the icon is
 * its own. */
export interface Subcategory {
  id: string;
  category_id: string;
  name: string;
  icon: string | null;
}

export type SubcategoryInput = Omit<Subcategory, "id">;

// Named LedgerRecord (not Record) to avoid shadowing TypeScript's built-in
// `Record<K, V>` utility type anywhere this is imported.
export interface LedgerRecord {
  id: string;
  account_id: string;
  category_id: string | null;
  subcategory_id: string | null;
  direction: RecordDirection;
  amount: string;
  payment_type: PaymentType;
  date: string;
  note: string | null;
  installment_purchase_id: string | null;
  installment_number: number | null;
}

export interface RecordInput {
  account_id: string;
  category_id?: string | null;
  subcategory_id?: string | null;
  direction: RecordDirection;
  amount: string;
  payment_type?: PaymentType;
  date: string;
  note?: string | null;
}

export interface InstallmentPurchase {
  id: string;
  account_id: string;
  category_id: string | null;
  subcategory_id: string | null;
  description: string;
  total_amount: string;
  installment_count: number;
  first_due_date: string;
  note: string | null;
  records: LedgerRecord[];
}

export interface InstallmentPurchaseInput {
  account_id: string;
  category_id?: string | null;
  subcategory_id?: string | null;
  description: string;
  total_amount: string;
  installment_count: number;
  first_due_date: string;
  note?: string | null;
}

export interface BalanceSummary {
  account_id: string;
  as_of: string;
  balance: string;
}

export interface MonthProjection {
  month: string;
  balance: string;
}

export interface BalanceProjection {
  account_id: string;
  projection: MonthProjection[];
}

export interface CommittedTotal {
  account_id: string;
  total: string;
}

export interface Commitments {
  account_id: string;
  items: LedgerRecord[];
}

export interface CashFlow {
  account_id: string;
  income: string;
  expense: string;
}

export interface CategoryExpense {
  category_id: string;
  name: string;
  color: string;
  total: string;
}

export interface ExpensesByCategory {
  account_id: string;
  items: CategoryExpense[];
}
