import { useQuery } from "@tanstack/react-query";
import { Card, Progress } from "antd";
import dayjs from "dayjs";
import { limitsApi } from "../api/limits";
import type { Budget } from "../api/types";
import { useAccounts } from "../context/AccountContext";
import { limitColor } from "../utils/colors";
import { BalanceStatement } from "./BalanceStatement";
import { formatMoney } from "./Money";

/** "Pode gastar", the first thing on the dashboard: what is left of each
 * spending limit this month, for how many days and how much a day, beside
 * what its verba really has (a limit can have room in a verba already
 * negative, and then it says so). Hidden when there are no limits. */
export function SpendCard({ budgets }: { budgets: Budget[] }) {
  const { accounts } = useAccounts();
  const limits = useQuery({ queryKey: ["limits"], queryFn: limitsApi.list }).data ?? [];
  const usage =
    useQuery({ queryKey: ["dashboard", "limits"], queryFn: () => limitsApi.usage() }).data ?? [];
  const lastDay = dayjs().endOf("month").format("DD/MM");

  return limits.map((limit) => {
    const u = usage.find((x) => x.limit_id === limit.id);
    if (!u) return null;
    const verba = accounts.find((a) => a.id === limit.account_id)?.name ?? "A verba";
    const balance = Number(budgets.find((b) => b.account_id === limit.account_id)?.balance ?? 0);
    const left = Number(u.left);
    const color = limitColor(u.status);
    return (
      <Card key={limit.id} size="small" className="summary-card spend-card">
        <div className="summary-card__item">
          <div className="summary-card__label">
            Pode gastar em {limit.name} até {lastDay}
          </div>
          <div className="summary-card__value">{formatMoney(Math.max(left, 0))}</div>
        </div>
        <div className="summary-card__item">
          <div className="summary-card__label">
            {u.days_left === 1
              ? "Último dia do mês"
              : `Por dia, nos ${u.days_left} dias que faltam`}
          </div>
          <div className="summary-card__value">{formatMoney(u.per_day ?? 0)}</div>
        </div>
        <div className="summary-card__item">
          <div className="summary-card__label">
            Gasto do limite: {formatMoney(u.spent)} de {formatMoney(u.monthly_amount)}
          </div>
          <Progress
            aria-label={`${limit.name}: ${u.percent}% usado`}
            percent={Math.min(Number(u.percent), 100)}
            showInfo={false}
            size="small"
            strokeColor={color}
          />
          {u.status !== "ok" && (
            <div className="summary-card__hint" style={{ color }}>
              {u.status === "over" ? `Passou ${formatMoney(-left)} do limite` : "Quase no limite"}
            </div>
          )}
        </div>
        <div className="summary-card__item">
          <div className="summary-card__label">Saldo de {verba}</div>
          <div
            className="summary-card__value summary-card__value--small"
            style={balance < 0 ? { color: "#dc2626" } : undefined}
          >
            {formatMoney(balance)}
          </div>
          {balance < 0 ? (
            <div className="summary-card__hint">
              Gastar mais aumenta a dívida.{" "}
              <BalanceStatement accountId={limit.account_id}>
                Por que está negativo?
              </BalanceStatement>
            </div>
          ) : (
            balance < left && (
              <div className="summary-card__hint">Menos do que falta do limite.</div>
            )
          )}
        </div>
      </Card>
    );
  });
}
