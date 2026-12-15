import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "antd";
import { budgetsApi } from "../api/budgets";
import { useAccounts } from "../context/AccountContext";
import { formatMoney } from "./Money";

/** The grid of account tiles at the top of the Dashboard — one tile per
 * account, colored like the account itself, showing its current balance and
 * its balance with debt (minus every future expense) at a glance — one
 * request for all of them (`/dashboard/budgets`). Clicking a tile selects that account everywhere else on the
 * page (and on Records/Installments, via the shared AccountContext).
 *
 * CSS Grid (`.accounts-overview`, in index.css) rather than antd's 24-col
 * Row/Col: with only a handful of accounts, a fixed-column grid leaves an
 * uneven gap on the last row at most breakpoints; `auto-fill` sizes tiles
 * to fill the row exactly, however many there are.
 */
export function AccountsOverview() {
  const { accounts, selectedAccountId, setSelectedAccountId } = useAccounts();

  const overviewQuery = useQuery({
    queryKey: ["dashboard", "budgets"],
    queryFn: budgetsApi.overview,
  });
  const budgets = new Map((overviewQuery.data?.budgets ?? []).map((b) => [b.account_id, b]));

  return (
    <div className="accounts-overview">
      {accounts.map((account) => {
        const isSelected = account.id === selectedAccountId;
        const budget = budgets.get(account.id);
        return (
          <button
            key={account.id}
            type="button"
            className={`account-tile${isSelected ? " account-tile--selected" : ""}`}
            style={{ "--tile-color": account.color } as React.CSSProperties}
            onClick={() => setSelectedAccountId(account.id)}
          >
            <div className="account-tile__name">
              {account.icon && <span>{account.icon}</span>}
              {account.name}
            </div>
            {overviewQuery.isLoading ? (
              <Skeleton.Input active size="small" style={{ marginTop: 4, height: 16 }} />
            ) : (
              <>
                <div
                  className={`account-tile__balance${budget && Number(budget.balance) < 0 ? " account-tile__balance--negative" : ""}`}
                >
                  {budget ? formatMoney(budget.balance) : "—"}
                </div>
                {budget && budget.balance_with_debt !== budget.balance && (
                  <div className="account-tile__debt">
                    com devedor {formatMoney(budget.balance_with_debt)}
                  </div>
                )}
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
