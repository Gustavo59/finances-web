import type { CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, Empty, Skeleton } from "antd";
import dayjs from "dayjs";
import { transactionsApi } from "../api/transactions";
import { categoriesApi } from "../api/categories";
import { Money } from "./Money";

/** The 5 most recent transactions for the selected account, mirroring
 * Wallet's Last Records widget — recent activity visible right on the
 * Dashboard, not just on the separate Transações page.
 *
 * `style` sets the card's own height (matched against its Cash Flow /
 * Compromissos futuros row siblings on the Dashboard) — the body scrolls
 * internally rather than growing the card.
 */
export function LastTransactionsCard({
  accountId,
  style,
}: {
  accountId: string;
  style?: CSSProperties;
}) {
  const { data: transactions, isLoading } = useQuery({
    queryKey: ["transactions", accountId, "recent"],
    // Up to today: future installments belong in "Compromissos futuros", not here.
    queryFn: () =>
      transactionsApi.list({
        account_id: accountId,
        date_to: dayjs().format("YYYY-MM-DD"),
        limit: 5,
      }),
  });
  const { data: categories } = useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list });

  return (
    <Card title="Últimas transações" size="small" className="fill-card" style={style}>
      {isLoading ? (
        <Skeleton active />
      ) : !transactions || transactions.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nenhuma transação ainda" />
      ) : (
        transactions.map((transaction) => {
          const category = categories?.find((c) => c.id === transaction.category_id);
          const color = transaction.transfer_id ? "#722ed1" : (category?.color ?? "#94a3b8");
          return (
            <div key={transaction.id} className="mini-row">
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                <div className="icon-bubble" style={{ background: `${color}1f`, color }}>
                  {transaction.transfer_id ? "⇄" : (category?.icon ?? "•")}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="mini-row__title">
                    {transaction.note ||
                      category?.name ||
                      (transaction.transfer_id ? "Transferência" : "Sem categoria")}
                  </div>
                  <div className="mini-row__meta">
                    {dayjs(transaction.date).format("DD [de] MMM")}
                    {category && transaction.note ? ` · ${category.name}` : ""}
                    {transaction.installment_number
                      ? ` · ${transaction.installment_number}ª parcela`
                      : ""}
                  </div>
                </div>
              </div>
              <span className="mini-row__amount">
                <Money
                  value={
                    transaction.direction === "expense"
                      ? `-${transaction.amount}`
                      : transaction.amount
                  }
                  colorize
                />
              </span>
            </div>
          );
        })
      )}
    </Card>
  );
}
