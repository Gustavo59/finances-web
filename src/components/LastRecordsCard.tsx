import { useQuery } from "@tanstack/react-query";
import { Card, Empty, Listy, Skeleton, Tag } from "antd";
import dayjs from "dayjs";
import { recordsApi } from "../api/records";
import { categoriesApi } from "../api/categories";
import { Money } from "./Money";

/** The 5 most recent records for the selected account, mirroring Wallet's
 * Last Records widget — recent activity visible right on the Dashboard,
 * not just on the separate Records page.
 */
export function LastRecordsCard({ accountId }: { accountId: string }) {
  const { data: records, isLoading } = useQuery({
    queryKey: ["records", accountId, "recent"],
    queryFn: () => recordsApi.list({ account_id: accountId, limit: 5 }),
  });
  const { data: categories } = useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list });

  return (
    <Card title="Last Records">
      {isLoading ? (
        <Skeleton active />
      ) : !records || records.length === 0 ? (
        <Empty description="Nenhum record ainda" />
      ) : (
        <Listy
          items={records}
          rowKey="id"
          itemRender={(record) => {
            const category = categories?.find((c) => c.id === record.category_id);
            return (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "8px 0",
                  borderBottom: "1px solid #f0f0f0",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    {category && <Tag color={category.color}>{category.name}</Tag>}
                    {record.installment_number && (
                      <Tag color="blue">{record.installment_number}ª</Tag>
                    )}
                  </div>
                  {record.note && (
                    <div
                      style={{
                        color: "rgba(0,0,0,0.65)",
                        fontSize: 13,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {record.note}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: "right", flexShrink: 0, marginLeft: 12 }}>
                  <Money
                    value={record.direction === "expense" ? `-${record.amount}` : record.amount}
                    colorize
                  />
                  <div style={{ color: "rgba(0,0,0,0.45)", fontSize: 12 }}>
                    {dayjs(record.date).format("DD/MM/YYYY")}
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
