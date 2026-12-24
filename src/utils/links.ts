/** Transações' search field, for the "/" shortcut. */
export const SEARCH_ID = "transactions-search";

/** What a link to Transações asks it to show (the router's location state). */
export interface TransactionsLink {
  accountId?: string;
  /** "cat:<id>", "sub:<id>", "none" (no category) or "wallets" (sent to a wallet). */
  category?: string;
  /** "YYYY-MM": the header's period moves to this month. */
  month?: string;
  /** Starts in the search field. */
  search?: boolean;
}
