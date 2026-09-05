import type { CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, Progress, Skeleton } from "antd";
import { dashboardApi } from "../api/dashboard";
import { formatMoney } from "./Money";

/** Income vs. expense for the given period, mirroring Wallet's Cash Flow
 * widget: a headline number, then two bars sized relative to each other
 * (not to some external max) so they visually compare income against
 * expense the same way Wallet's does.
 *
 * `style` sets the card's own height (its dashboard row siblings pass a
 * matching one so the row lines up) — the body itself scrolls internally
 * via `styles.body` rather than growing the card, so the row's height
 * never grows past what was asked for.
 */
export function CashFlowCard({
  accountId,
  dateFrom,
  dateTo,
  style,
}: {
  accountId: string;
  dateFrom: string;
  dateTo: string;
  style?: CSSProperties;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard", "cash-flow", accountId, dateFrom, dateTo],
    queryFn: () => dashboardApi.cashFlow(accountId, dateFrom, dateTo),
  });

  const income = Number(data?.income ?? 0);
  const expense = Number(data?.expense ?? 0);
  const total = income + expense;
  const incomePercent = total > 0 ? Math.round((income / total) * 100) : 0;
  const expensePercent = total > 0 ? Math.round((expense / total) * 100) : 0;

  return (
    <Card
      title="Cash Flow"
      size="small"
      style={{ display: "flex", flexDirection: "column", ...style }}
      styles={{ body: { flex: 1, overflowY: "auto", minHeight: 0 } }}
    >
      {isLoading ? (
        <Skeleton active />
      ) : (
        <>
          <div style={{ fontSize: 20, fontWeight: "bold", marginBottom: 10 }}>
            {formatMoney(income - expense)}
          </div>

          <div style={{ marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <span>Receita</span>
              <span style={{ fontWeight: 500 }}>{formatMoney(income)}</span>
            </div>
            <Progress percent={incomePercent} showInfo={false} strokeColor="#52c41a" />
          </div>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <span>Despesa</span>
              <span style={{ fontWeight: 500 }}>{formatMoney(expense)}</span>
            </div>
            <Progress percent={expensePercent} showInfo={false} strokeColor="#f5222d" />
          </div>
        </>
      )}
    </Card>
  );
}
