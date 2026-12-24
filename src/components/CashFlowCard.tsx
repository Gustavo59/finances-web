import type { CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, Progress, Skeleton } from "antd";
import { dashboardApi } from "../api/dashboard";
import { formatMoney } from "./Money";

/** Income vs. expense for the given period ("Fluxo de caixa"), mirroring Wallet's Cash Flow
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
  /** null: every account (the overview). */
  accountId: string | null;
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
  // Below zero when more was refunded than spent: an empty bar.
  const spent = Math.max(expense, 0);
  const total = income + spent;
  const incomePercent = total > 0 ? Math.round((income / total) * 100) : 0;
  const expensePercent = total > 0 ? Math.round((spent / total) * 100) : 0;

  return (
    <Card title="Fluxo de caixa" size="small" className="fill-card" style={style}>
      {isLoading ? (
        <Skeleton active />
      ) : (
        <>
          <div style={{ fontSize: 12, color: "#64748b" }}>Resultado do período</div>
          <div
            style={{
              fontSize: 24,
              fontWeight: 700,
              marginBottom: 14,
              fontVariantNumeric: "tabular-nums",
              color:
                income - expense < 0 ? "#dc2626" : income - expense > 0 ? "#16a34a" : "#0f172a",
            }}
          >
            {formatMoney(income - expense)}
          </div>

          <div style={{ marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <span style={{ color: "#475569" }}>Receitas</span>
              <span style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                {formatMoney(income)}
              </span>
            </div>
            <Progress
              percent={incomePercent}
              showInfo={false}
              strokeColor="#16a34a"
              size={{ height: 8 }}
            />
          </div>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <span style={{ color: "#475569" }}>Gastos</span>
              <span style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                {formatMoney(expense)}
              </span>
            </div>
            <Progress
              percent={expensePercent}
              showInfo={false}
              strokeColor="#94a3b8"
              size={{ height: 8 }}
            />
          </div>
        </>
      )}
    </Card>
  );
}
