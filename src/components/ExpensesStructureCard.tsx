import { Suspense, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, Empty, Skeleton } from "antd";
import { useNavigate } from "react-router-dom";
import { Pie } from "./charts";
import { dashboardApi } from "../api/dashboard";
import { subcategoriesApi } from "../api/subcategories";
import type { TransactionsLink } from "../utils/links";
import { formatMoney } from "./Money";

/** "R$ 80,00 a mais" than the average. */
function fromAverage(total: number, average: number): string {
  const difference = Math.round((total - average) * 100) / 100;
  if (difference === 0) return "igual";
  return `${formatMoney(Math.abs(difference))} a ${difference > 0 ? "mais" : "menos"}`;
}

/** This period's expenses broken down by category ("Gastos por categoria") —
 * a donut chart plus a legend list with amounts, mirroring Wallet's
 * Expenses Structure widget.
 * Each category already carries its own color (set when the category was
 * created), so the chart uses an identity color scale instead of an
 * auto-generated categorical palette.
 *
 * With `compare` (a whole month) each category also says its average over
 * the 3 months before, up to the same day, and how far from it this one is.
 *
 * `style` sets the card's own height — the body scrolls internally rather
 * than growing the card when there are many categories.
 */
export function ExpensesStructureCard({
  accountId,
  dateFrom,
  dateTo,
  compare = false,
  style,
}: {
  /** null: every account (the overview). */
  accountId: string | null;
  dateFrom: string;
  dateTo: string;
  compare?: boolean;
  style?: CSSProperties;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard", "expenses-by-category", accountId, dateFrom, dateTo, compare],
    queryFn: () => dashboardApi.expensesByCategory(accountId, dateFrom, dateTo, compare),
  });

  const subcategories =
    useQuery({ queryKey: ["subcategories"], queryFn: () => subcategoriesApi.list() }).data ?? [];
  /** A row is a subcategory when there is one, else a category, "none" or "wallets". */
  const categoryToken = (id: string) =>
    id === "none" || id === "wallets"
      ? id
      : `${subcategories.some((s) => s.id === id) ? "sub" : "cat"}:${id}`;
  const navigate = useNavigate();

  const items = data?.items ?? [];
  // Each category's own color (picked so related kinds share a hue family).
  const spent = items.filter((item) => Number(item.total) > 0);
  const months = data?.compared_months ?? 0;
  const chartData = spent.map((item) => ({ ...item, total: Number(item.total) }));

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
          {months > 0 && (
            <div className="muted" style={{ fontSize: 12, textAlign: "center", marginTop: 8 }}>
              Ao lado da média {months === 1 ? "do mês anterior" : `dos ${months} meses anteriores`}
              {data?.compared_to_day != null && `, até o dia ${data.compared_to_day}`}
            </div>
          )}
          <div style={{ marginTop: 8 }}>
            {items.map((item) => (
              <div
                key={item.category_id}
                className="category-row"
                onClick={() =>
                  navigate("/transactions", {
                    state: {
                      accountId: accountId ?? undefined,
                      category: categoryToken(item.category_id),
                    } satisfies TransactionsLink,
                  })
                }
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
                <span className="category-line">
                  <span className="category-line__name">
                    <button type="button" className="text-button">
                      {item.name}
                    </button>
                  </span>
                  <span style={{ fontWeight: 600 }}>{formatMoney(item.total)}</span>
                  {item.average !== null && (
                    <>
                      <span className="muted">média {formatMoney(item.average)}</span>
                      <span className="muted">
                        {fromAverage(Number(item.total), Number(item.average))}
                      </span>
                    </>
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
