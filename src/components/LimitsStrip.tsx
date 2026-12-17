import { useQuery } from "@tanstack/react-query";
import { Card, Progress } from "antd";
import { limitsApi } from "../api/limits";
import { formatMoney } from "./Money";

/** The dashboard's line for this month's spending limits (warning at 80%,
 * red past the ceiling). Hidden when there are none. */
export function LimitsStrip() {
  const limits = useQuery({ queryKey: ["limits"], queryFn: limitsApi.list }).data ?? [];
  const usage =
    useQuery({ queryKey: ["dashboard", "limits"], queryFn: () => limitsApi.usage() }).data ?? [];
  if (limits.length === 0) return null;

  return (
    <Card size="small">
      <div style={{ display: "flex", gap: 32, flexWrap: "wrap", alignItems: "center" }}>
        {limits.map((limit) => {
          const u = usage.find((x) => x.limit_id === limit.id);
          const percent = Number(u?.percent ?? 0);
          const color =
            u?.status === "over" ? "#dc2626" : u?.status === "near" ? "#d97706" : "#64748b";
          return (
            <div key={limit.id} style={{ minWidth: 240, flex: 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                <span style={{ fontWeight: 500 }}>{limit.name} este mês</span>
                <span className="num" style={{ color: u?.status === "ok" ? undefined : color }}>
                  {formatMoney(u?.spent ?? 0)} de {formatMoney(limit.monthly_amount)}
                </span>
              </div>
              <Progress
                percent={Math.min(percent, 100)}
                showInfo={false}
                size="small"
                strokeColor={color}
              />
              <div className="muted" style={{ fontSize: 12 }}>
                {u?.status === "over"
                  ? `Passou ${formatMoney(-Number(u.left))} do limite`
                  : u?.status === "near"
                    ? `Quase no limite: faltam ${formatMoney(u.left)}`
                    : `Faltam ${formatMoney(u?.left ?? limit.monthly_amount)}`}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
