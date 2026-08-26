import { useQueries } from "@tanstack/react-query";
import { Col, Row, Skeleton } from "antd";
import { dashboardApi } from "../api/dashboard";
import { useAccounts } from "../context/AccountContext";
import { formatMoney } from "./Money";

/** The grid of account tiles at the top of the Dashboard — one tile per
 * account, colored like the account itself, showing its current balance at
 * a glance. Clicking a tile selects that account everywhere else on the
 * page (and on Records/Installments, via the shared AccountContext).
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
    <Row gutter={[12, 12]} style={{ marginBottom: 24 }}>
      {accounts.map((account, index) => {
        const isSelected = account.id === selectedAccountId;
        const balanceQuery = balanceQueries[index];
        return (
          <Col key={account.id} xs={12} sm={8} md={6} lg={4}>
            <button
              type="button"
              onClick={() => setSelectedAccountId(account.id)}
              style={{
                width: "100%",
                textAlign: "left",
                cursor: "pointer",
                border: isSelected ? "2px solid rgba(0,0,0,0.65)" : "2px solid transparent",
                borderRadius: 8,
                padding: 12,
                background: account.color,
                color: "#fff",
              }}
            >
              <div style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis" }}>
                {account.name}
              </div>
              {balanceQuery.isLoading ? (
                <Skeleton.Input active size="small" style={{ marginTop: 4 }} />
              ) : (
                <div style={{ fontWeight: 500 }}>
                  {balanceQuery.data ? formatMoney(balanceQuery.data.balance) : "—"}
                </div>
              )}
            </button>
          </Col>
        );
      })}
    </Row>
  );
}
