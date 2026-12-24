import { Suspense, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, Empty, Skeleton } from "antd";
import { Pie } from "./charts";
import { dashboardApi } from "../api/dashboard";
import { formatMoney } from "./Money";

/** This period's expenses broken down by category ("Gastos por categoria") —
 * a donut chart plus a legend list with amounts, mirroring Wallet's
 * Expenses Structure widget.
 * Each category already carries its own color (set when the category was
 * created), so the chart uses an identity color scale instead of an
 * auto-generated categorical palette.
 *
 * `style` sets the card's own height — the body scrolls internally rather
 * than growing the card when there are many categories.
 */
export function ExpensesStructureCard({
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
    queryKey: ["dashboard", "expenses-by-category", accountId, dateFrom, dateTo],
    queryFn: () => dashboardApi.expensesByCategory(accountId, dateFrom, dateTo),
  });

  const items = data?.items ?? [];
  // Each category's own color (picked so related kinds share a hue family).
  const chartData = items.map((item) => ({ ...item, total: Number(item.total) }));

  return (
    <Card title="Gastos por categoria" size="small" className="fill-card" style={style}>
      {isLoading ? (
        <Skeleton active />
      ) : items.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Nenhum gasto categorizado neste período"
        />
      ) : (
        <div>
          <div style={{ height: 130 }}>
            <Suspense fallback={null}>
              <Pie
                data={chartData}
                angleField="total"
                colorField="color"
                scale={{ color: { type: "identity" } }}
                innerRadius={0.68}
                height={130}
                style={{ stroke: "#fff", lineWidth: 2 }}
                legend={false}
                tooltip={{
                  items: [{ field: "name" }, { field: "total", valueFormatter: formatMoney }],
                }}
              />
            </Suspense>
          </div>
          <div style={{ marginTop: 8 }}>
            {items.map((item) => (
              <div
                key={item.category_id}
                style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    background: item.color,
                    flexShrink: 0,
                  }}
                />
                <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>
                  {item.name}
                </span>
                <span style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                  {formatMoney(item.total)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
