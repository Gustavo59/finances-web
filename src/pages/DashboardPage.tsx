import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, Empty, Skeleton, Table, Tooltip } from "antd";
import { Line } from "@ant-design/plots";
import dayjs from "dayjs";
import { budgetsApi } from "../api/budgets";
import { dashboardApi } from "../api/dashboard";
import { recurrencesApi } from "../api/recurrences";
import type { Account, Budget } from "../api/types";
import { recoveryText } from "../components/BudgetBits";
import { useAccounts } from "../context/AccountContext";
import { CashFlowCard } from "../components/CashFlowCard";
import { ExpensesStructureCard } from "../components/ExpensesStructureCard";
import { LastTransactionsCard } from "../components/LastTransactionsCard";
import { PageHeader } from "../components/PageHeader";
import { formatMoney, formatMoneyCompact } from "../components/Money";
import { getPeriodRange, type Period } from "../components/PeriodSelector";

const SCOPE_KEY = "dashboard-scope";

/**
 * "Visão geral": every account at once by default — totals, a table of the
 * budgets (balance, with debt, monthly amount, when each is back to
 * positive) and the cards below for all of them. Clicking an account in the
 * table narrows everything to it; clicking it again goes back to all.
 * Kept deliberately low on color: neutral surfaces, the account's color only
 * as a dot, red only for negative amounts.
 */
export function DashboardPage({ period }: { period: Period }) {
  const { accounts } = useAccounts();
  const [scope, setScopeState] = useState<string | null>(() => localStorage.getItem(SCOPE_KEY));
  const setScope = (id: string | null) => {
    setScopeState(id);
    if (id) localStorage.setItem(SCOPE_KEY, id);
    else localStorage.removeItem(SCOPE_KEY);
  };
  // A remembered account that no longer exists means "all".
  const scopeId = scope && accounts.some((a) => a.id === scope) ? scope : null;
  const scopeAccount = accounts.find((a) => a.id === scopeId);

  const periodRange = getPeriodRange(period);
  const periodFrom = periodRange.from.format("YYYY-MM-DD");
  const periodTo = periodRange.to.format("YYYY-MM-DD");

  const budgetsQuery = useQuery({
    queryKey: ["dashboard", "budgets"],
    queryFn: budgetsApi.overview,
  });
  const budgets = budgetsQuery.data?.budgets ?? [];
  const budgetById = new Map(budgets.map((b) => [b.account_id, b]));
  const inScope = scopeId ? budgets.filter((b) => b.account_id === scopeId) : budgets;
  const sum = (pick: (b: Budget) => string) =>
    inScope.reduce((total, b) => total + Number(pick(b)), 0);

  const projectionQuery = useQuery({
    queryKey: ["dashboard", "projection", scopeId],
    queryFn: () => dashboardApi.projection(scopeId, 6),
  });
  const commitmentsQuery = useQuery({
    queryKey: ["dashboard", "commitments", scopeId],
    queryFn: () => dashboardApi.commitments(scopeId),
  });
  // This month's recurring bills not launched yet are committed too (the
  // API counts them); they only exist as recurrences, so list them from there.
  const recurrencesQuery = useQuery({ queryKey: ["recurrences"], queryFn: recurrencesApi.list });
  const monthEnd = dayjs().endOf("month").format("YYYY-MM-DD");
  const accountName = new Map(accounts.map((a) => [a.id, a.name]));
  const commitments = [
    ...(commitmentsQuery.data?.items ?? []).map((t) => ({
      id: t.id,
      note: t.note,
      date: t.date,
      amount: t.amount,
      accountId: t.account_id,
      recurring: false,
    })),
    ...(recurrencesQuery.data ?? [])
      .filter(
        (r) =>
          (!scopeId || r.account_id === scopeId) &&
          r.direction === "expense" &&
          r.next_date &&
          r.next_date <= monthEnd,
      )
      .map((r) => ({
        id: `rec-${r.id}`,
        note: r.description,
        date: r.next_date!,
        amount: r.amount,
        accountId: r.account_id,
        recurring: true,
      })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  if (accounts.length === 0) {
    return (
      <div>
        <PageHeader title="Visão geral" />
        <Empty description="Crie uma conta para começar" />
      </div>
    );
  }

  const chartData = (projectionQuery.data?.projection ?? []).flatMap((point) => {
    const month = dayjs(`${point.month}-01`).format("MMM/YY");
    return [
      { month, series: "Saldo", balance: Number(point.balance) },
      { month, series: "Com devedor", balance: Number(point.balance_with_debt) },
    ];
  });
  const loading = budgetsQuery.isLoading;
  const negativeCount = inScope.filter((b) => Number(b.balance) < 0).length;
  const salary = budgetsQuery.data?.monthly_salary;

  const rows = accounts.map((account) => ({ account, budget: budgetById.get(account.id) }));

  return (
    <div className="dashboard">
      <Card size="small" className="summary-card">
        <div className="summary-card__item summary-card__item--title">
          <div className="summary-card__label">Mostrando</div>
          <div className="summary-card__scope">
            {scopeAccount ? (
              <>
                <span className="dot" style={{ background: scopeAccount.color }} />
                {scopeAccount.name}
              </>
            ) : (
              "Todas as contas"
            )}
          </div>
          {scopeAccount ? (
            <a className="summary-card__hint summary-card__link" onClick={() => setScope(null)}>
              ← ver todas
            </a>
          ) : (
            <div className="summary-card__hint">clique numa verba para filtrar</div>
          )}
        </div>
        <SummaryItem label="Saldo" value={sum((b) => b.balance)} loading={loading} />
        <SummaryItem
          label="Com devedor"
          value={sum((b) => b.balance_with_debt)}
          loading={loading}
        />
        <SummaryItem
          label="Comprometido"
          value={sum((b) => b.committed)}
          loading={loading}
          neutral
        />
        <div className="summary-card__item">
          <div className="summary-card__label">Verbas por mês</div>
          <div className="summary-card__value summary-card__value--small">
            {loading ? "—" : formatMoney(sum((b) => b.monthly_amount))}
          </div>
          <div className="summary-card__hint">
            {!scopeId && salary != null
              ? `de ${formatMoney(salary)} de salário`
              : negativeCount > 0
                ? `${negativeCount} ${negativeCount === 1 ? "verba negativa" : "verbas negativas"}`
                : "tudo no positivo"}
          </div>
        </div>
      </Card>

      <div className="dashboard__row dashboard__row--wide">
        <Card title="Verbas" size="small" className="fill-card" styles={{ body: { padding: 0 } }}>
          <Table
            size="small"
            pagination={false}
            loading={loading}
            rowKey={(r) => r.account.id}
            dataSource={rows}
            rowClassName={(r) =>
              r.account.id === scopeId ? "budget-row budget-row--active" : "budget-row"
            }
            onRow={(r) => ({
              onClick: () => setScope(r.account.id === scopeId ? null : r.account.id),
            })}
            columns={[
              {
                title: "Conta",
                render: (_, r: { account: Account }) => (
                  <span className="budget-name">
                    <span className="dot" style={{ background: r.account.color }} />
                    {r.account.icon && <span>{r.account.icon}</span>}
                    {r.account.name}
                  </span>
                ),
              },
              {
                title: "Saldo",
                align: "right",
                render: (_, r: { budget?: Budget }) => <Amount value={r.budget?.balance} />,
              },
              {
                title: "Com devedor",
                align: "right",
                render: (_, r: { budget?: Budget }) => (
                  <Amount value={r.budget?.balance_with_debt} />
                ),
              },
              {
                title: "Verba/mês",
                align: "right",
                render: (_, r: { budget?: Budget }) =>
                  r.budget && Number(r.budget.monthly_amount) > 0 ? (
                    <span className="num">{formatMoney(r.budget.monthly_amount)}</span>
                  ) : (
                    <span className="muted">—</span>
                  ),
              },
              {
                title: (
                  <Tooltip title="Quando o saldo com devedor volta ao positivo de vez">
                    Sem dívidas em
                  </Tooltip>
                ),
                align: "right",
                render: (_, r: { budget?: Budget }) => (
                  <span className="muted">
                    {r.budget ? recoveryText(r.budget.recovery_with_debt) : "—"}
                  </span>
                ),
              },
            ]}
            summary={() =>
              rows.length > 1 ? (
                <Table.Summary.Row className="budget-total">
                  <Table.Summary.Cell index={0}>Total</Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="right">
                    <Amount value={String(budgets.reduce((t, b) => t + Number(b.balance), 0))} />
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={2} align="right">
                    <Amount
                      value={String(budgets.reduce((t, b) => t + Number(b.balance_with_debt), 0))}
                    />
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={3} align="right">
                    <span className="num">
                      {formatMoney(budgets.reduce((t, b) => t + Number(b.monthly_amount), 0))}
                    </span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={4} />
                </Table.Summary.Row>
              ) : null
            }
          />
        </Card>
        <Card
          title="Saldo projetado"
          extra={
            <Tooltip title="Fim de cada mês: verbas, recorrentes e lançamentos futuros. 'Com devedor' desconta as despesas dos meses seguintes.">
              <span className="muted" style={{ fontSize: 12 }}>
                próximos 6 meses
              </span>
            </Tooltip>
          }
          size="small"
          className="fill-card"
          styles={{ body: { overflow: "hidden" } }}
        >
          {projectionQuery.isLoading ? (
            <Skeleton active />
          ) : (
            <div style={{ height: "100%", minHeight: 160 }}>
              <Line
                data={chartData}
                xField="month"
                yField="balance"
                colorField="series"
                autoFit
                shapeField="smooth"
                scale={{ color: { range: ["#0f172a", "#94a3b8"] } }}
                style={{ lineWidth: 2 }}
                axis={{
                  y: {
                    labelFormatter: (v: number) => formatMoneyCompact(v),
                    grid: true,
                    gridLineDash: [3, 3],
                  },
                  x: { line: false, tick: false },
                }}
                legend={{ color: { position: "top", layout: { justifyContent: "flex-end" } } }}
                tooltip={{
                  items: [{ channel: "y", valueFormatter: (v: number) => formatMoney(v) }],
                }}
              />
            </div>
          )}
        </Card>
      </div>

      <div className="dashboard__row dashboard__row--4">
        <CashFlowCard accountId={scopeId} dateFrom={periodFrom} dateTo={periodTo} />
        <ExpensesStructureCard accountId={scopeId} dateFrom={periodFrom} dateTo={periodTo} />
        <Card title="Compromissos futuros" size="small" className="fill-card">
          {commitmentsQuery.isLoading ? (
            <Skeleton active />
          ) : commitments.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nada a pagar pela frente" />
          ) : (
            commitments.map((item) => (
              <div key={item.id} className="mini-row">
                <div style={{ minWidth: 0 }}>
                  <div className="mini-row__title">{item.note}</div>
                  <div className="mini-row__meta">
                    {dayjs(item.date).format("DD [de] MMM")}
                    {!scopeId && ` · ${accountName.get(item.accountId) ?? ""}`}
                    {item.recurring && " · recorrente"}
                  </div>
                </div>
                <span className="mini-row__amount">{formatMoney(item.amount)}</span>
              </div>
            ))
          )}
        </Card>
        <LastTransactionsCard accountId={scopeId} />
      </div>
    </div>
  );
}

/** A money cell: red only when negative. */
function Amount({ value }: { value: string | undefined }) {
  if (value === undefined) return <span className="muted">—</span>;
  return (
    <span className="num" style={Number(value) < 0 ? { color: "#dc2626" } : undefined}>
      {formatMoney(value)}
    </span>
  );
}

function SummaryItem({
  label,
  value,
  loading,
  neutral,
}: {
  label: string;
  value: number;
  loading: boolean;
  neutral?: boolean;
}) {
  return (
    <div className="summary-card__item">
      <div className="summary-card__label">{label}</div>
      {loading ? (
        <Skeleton.Input active size="small" style={{ marginTop: 6 }} />
      ) : (
        <div
          className="summary-card__value"
          style={!neutral && value < 0 ? { color: "#dc2626" } : undefined}
        >
          {formatMoney(value)}
        </div>
      )}
    </div>
  );
}
