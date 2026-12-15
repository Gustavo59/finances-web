import type { CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, Empty, Listy, Skeleton, Tag } from "antd";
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
    <Card
      title="Últimas transações"
      size="small"
      style={{ display: "flex", flexDirection: "column", ...style }}
      styles={{ body: { flex: 1, overflowY: "auto", minHeight: 0 } }}
    >
      {isLoading ? (
        <Skeleton active />
      ) : !transactions || transactions.length === 0 ? (
        <Empty description="Nenhuma transação ainda" />
      ) : (
        <Listy
          items={transactions}
          rowKey="id"
          itemRender={(transaction) => {
            const category = categories?.find((c) => c.id === transaction.category_id);
            return (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "6px 0",
                  borderBottom: "1px solid #f0f0f0",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    {category && <Tag color={category.color}>{category.name}</Tag>}
                    {transaction.transfer_id && <Tag color="purple">Transferência</Tag>}
                    {transaction.installment_number && (
                      <Tag color="blue">{transaction.installment_number}ª</Tag>
                    )}
                  </div>
                  {transaction.note && (
                    <div
                      style={{
                        color: "rgba(0,0,0,0.65)",
                        fontSize: 13,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {transaction.note}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: "right", flexShrink: 0, marginLeft: 12 }}>
                  <Money
                    value={
                      transaction.direction === "expense"
                        ? `-${transaction.amount}`
                        : transaction.amount
                    }
                    colorize
                  />
                  <div style={{ color: "rgba(0,0,0,0.45)", fontSize: 12 }}>
                    {dayjs(transaction.date).format("DD/MM/YYYY")}
                  </div>
                </div>
              </div>
            );
          }}
        />
      )}
    </Card>
  );
}
