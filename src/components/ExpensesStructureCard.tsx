import type { CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, Col, Empty, Row, Skeleton } from "antd";
import { Pie } from "@ant-design/plots";
import { dashboardApi } from "../api/dashboard";
import { formatMoney } from "./Money";

/** This month's expenses broken down by category — a donut chart plus a
 * legend list with amounts, mirroring Wallet's Expenses Structure widget.
 * Each category already carries its own color (set when the category was
 * created), so the chart uses an identity color scale instead of an
 * auto-generated categorical palette.
 *
 * `style` sets the card's own height (matched against its "Saldo
 * projetado" row sibling on the Dashboard) — the body scrolls internally
 * rather than growing the card when there are many categories.
 */
export function ExpensesStructureCard({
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
    queryKey: ["dashboard", "expenses-by-category", accountId, dateFrom, dateTo],
    queryFn: () => dashboardApi.expensesByCategory(accountId, dateFrom, dateTo),
  });

  const items = data?.items ?? [];
  const chartData = items.map((item) => ({ ...item, total: Number(item.total) }));

  return (
    <Card
      title="Expenses Structure"
      size="small"
      style={{ display: "flex", flexDirection: "column", ...style }}
      styles={{ body: { flex: 1, overflowY: "auto", minHeight: 0 } }}
    >
      {isLoading ? (
        <Skeleton active />
      ) : items.length === 0 ? (
        <Empty description="Nenhum gasto categorizado nesse período" />
      ) : (
        <Row gutter={16} align="middle">
          <Col span={12}>
            <Pie
              data={chartData}
              angleField="total"
              colorField="color"
              scale={{ color: { type: "identity" } }}
              innerRadius={0.6}
              height={150}
              legend={false}
              tooltip={{
                items: [{ field: "name" }, { field: "total", valueFormatter: formatMoney }],
              }}
            />
          </Col>
          <Col span={12}>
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
                <span style={{ color: "rgba(0,0,0,0.65)" }}>{formatMoney(item.total)}</span>
              </div>
            ))}
          </Col>
        </Row>
      )}
    </Card>
  );
}
