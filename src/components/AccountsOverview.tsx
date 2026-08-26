import { useQueries } from "@tanstack/react-query";
import { Skeleton } from "antd";
import { dashboardApi } from "../api/dashboard";
import { useAccounts } from "../context/AccountContext";
import { formatMoney } from "./Money";

/** The grid of account tiles at the top of the Dashboard — one tile per
 * account, colored like the account itself, showing its current balance at
 * a glance. Clicking a tile selects that account everywhere else on the
 * page (and on Records/Installments, via the shared AccountContext).
 *
 * CSS Grid (`.accounts-overview`, in index.css) rather than antd's 24-col
 * Row/Col: with only a handful of accounts, a fixed-column grid leaves an
 * uneven gap on the last row at most breakpoints; `auto-fill` sizes tiles
 * to fill the row exactly, however many there are.
 */
export function AccountsOverview() {
  const { accounts, selectedAccountId, setSelectedAccountId } = useAccounts();

  const balanceQueries = useQueries({
    queries: accounts.map((account) => ({
      queryKey: ["dashboard", "balance", account.id],
      queryFn: () => dashboardApi.balance(account.id),
    })),
  });

  return (
    <div className="accounts-overview">
      {accounts.map((account, index) => {
        const isSelected = account.id === selectedAccountId;
        const balanceQuery = balanceQueries[index];
        return (
          <button
            key={account.id}
            type="button"
            className={`account-tile${isSelected ? " account-tile--selected" : ""}`}
            style={{ background: account.color }}
            onClick={() => setSelectedAccountId(account.id)}
          >
            <div className="account-tile__name">{account.name}</div>
            {balanceQuery.isLoading ? (
              <Skeleton.Input active size="small" style={{ marginTop: 2, height: 16 }} />
            ) : (
              <div className="account-tile__balance">
                {balanceQuery.data ? formatMoney(balanceQuery.data.balance) : "—"}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
