import { useQuery } from "@tanstack/react-query";
import { Card, Progress } from "antd";
import { limitsApi } from "../api/limits";
import { walletsApi } from "../api/trips";
import { useAccounts } from "../context/AccountContext";
import { formatCurrency } from "../utils/currency";
import { formatMoney } from "./Money";

/** The dashboard's line for this month's spending limits (warning at 80%,
 * red past the ceiling) and what sits in the wallets. Hidden when there is
 * neither. */
export function LimitsStrip() {
  const { wallets } = useAccounts();
  const limits = useQuery({ queryKey: ["limits"], queryFn: limitsApi.list }).data ?? [];
  const usage =
    useQuery({ queryKey: ["dashboard", "limits"], queryFn: () => limitsApi.usage() }).data ?? [];
  const balances =
    useQuery({
      queryKey: ["dashboard", "wallets"],
      queryFn: walletsApi.balances,
      enabled: wallets.length > 0,
    }).data ?? [];
  const held = balances.flatMap((b) =>
    b.currencies
      .filter((c) => Number(c.balance) !== 0)
      .map((c) => ({ ...c, wallet: wallets.find((w) => w.id === b.account_id)?.name })),
  );
  if (limits.length === 0 && held.length === 0) return null;

  return (
    <Card size="small" style={{ marginBottom: 12 }}>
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
        {held.length > 0 && (
          <div>
            <div className="muted" style={{ fontSize: 12 }}>
              Nas carteiras
            </div>
            {held.map((c) => (
              <div key={`${c.wallet}-${c.currency}`} style={{ fontSize: 13 }}>
                <b className="num">{formatCurrency(c.balance, c.currency)}</b>{" "}
                <span className="muted">
                  {c.wallet}
                  {c.currency !== "BRL" && ` · custou ${formatMoney(c.cost)}`}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
