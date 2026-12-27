import { useState } from "react";
import { SpendCard } from "../components/SpendCard";
import { useQuery } from "@tanstack/react-query";
import { Card, Empty, Skeleton, Table, Tooltip } from "antd";
import dayjs from "dayjs";
import { useNavigate } from "react-router-dom";
import { budgetsApi } from "../api/budgets";
import { dashboardApi } from "../api/dashboard";
import { recurrencesApi } from "../api/recurrences";
import { planningApi } from "../api/planning";
import type { Account, Budget, FutureMonth, Transaction } from "../api/types";
import { formatMonth, recoveryText } from "../utils/budgets";
import { useAccounts } from "../context/AccountContext";
import { BalanceStatement } from "../components/BalanceStatement";
import { CashFlowCard } from "../components/CashFlowCard";
import { ExpensesStructureCard } from "../components/ExpensesStructureCard";
import { LastTransactionsCard } from "../components/LastTransactionsCard";
import { TransactionEditor } from "../components/TransactionEditor";
import { PageHeader } from "../components/PageHeader";
import { formatMoney } from "../components/Money";
import { walletsApi } from "../api/trips";
import { formatCurrency } from "../utils/currency";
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
  const { accounts, wallets } = useAccounts();
  const [scope, setScopeState] = useState<string | null>(() => localStorage.getItem(SCOPE_KEY));
  const setScope = (id: string | null) => {
    setScopeState(id);
    if (id) localStorage.setItem(SCOPE_KEY, id);
    else localStorage.removeItem(SCOPE_KEY);
  };
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Transaction | null>(null);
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
  // A period past this month shows that month projected: balances at its end
  // (from /dashboard/future) instead of today's, and what is planned for it.
  const currentMonth = dayjs().startOf("month");
  const futureTarget = periodRange.from.isAfter(currentMonth.endOf("month"))
    ? periodRange.to.startOf("month")
    : null;
  const monthsAhead = futureTarget ? futureTarget.diff(currentMonth, "month") : 0;
  const futureQuery = useQuery({
    queryKey: ["dashboard", "future", monthsAhead],
    queryFn: () => planningApi.future(monthsAhead),
    enabled: futureTarget !== null,
  });
  const futureMonth = futureTarget ? futureQuery.data?.[futureQuery.data.length - 1] : undefined;
  const budgets = (budgetsQuery.data?.budgets ?? []).map((b) => {
    const row = futureMonth?.accounts.find((a) => a.account_id === b.account_id);
    if (!row) return b;
    return {
      ...b,
      balance: row.balance,
      balance_with_debt: row.balance_with_debt,
      committed: String(Number(row.balance) - Number(row.balance_with_debt)),
      monthly_amount: row.allocation,
    };
  });
  const budgetById = new Map(budgets.map((b) => [b.account_id, b]));
  const inScope = scopeId ? budgets.filter((b) => b.account_id === scopeId) : budgets;
  const sum = (pick: (b: Budget) => string) =>
    inScope.reduce((total, b) => total + Number(pick(b)), 0);

  // Wallets sit under the verbas in the same card: money of his own, just kept apart.
  const walletBalances =
    useQuery({
      queryKey: ["dashboard", "wallets"],
      queryFn: walletsApi.balances,
      enabled: wallets.length > 0,
    }).data ?? [];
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
      recurrenceId: null as string | null,
      transaction: t as Transaction | null,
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
        recurrenceId: r.id,
        transaction: null,
      })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  if (accounts.length === 0) {
    return (
      <div>
        <PageHeader title="Visão geral" />
        <Empty description="Crie uma verba para começar" />
      </div>
    );
  }

  // Today's balances never stand in for a projection still loading.
  const loading = budgetsQuery.isLoading || (futureTarget !== null && !futureMonth);
  const negativeCount = inScope.filter((b) => Number(b.balance) < 0).length;
  const salary = futureMonth ? futureMonth.salary : budgetsQuery.data?.monthly_salary;

  const rows = accounts.map((account) => ({ account, budget: budgetById.get(account.id) }));

  return (
    <div className="dashboard">
      <h1 className="visually-hidden">Visão geral</h1>
      {/* Top of the grid: what can be spent and the summary share one row track. */}
      <div className="dashboard__top">
        {!futureTarget && budgetsQuery.data && <SpendCard budgets={budgetsQuery.data.budgets} />}
        <Card size="small" className="summary-card">
          <div className="summary-card__item summary-card__item--title">
            <div className="summary-card__label">
              {futureTarget
                ? `Projeção para o fim de ${futureTarget.format("MMM/YY")}`
                : "Mostrando"}
            </div>
            <div className="summary-card__scope">
              {scopeAccount ? (
                <>
                  <span className="dot" style={{ background: scopeAccount.color }} />
                  {scopeAccount.name}
                </>
              ) : (
                "Todas as verbas"
              )}
            </div>
            {scopeAccount ? (
              <div className="summary-card__hint">
                <button
                  type="button"
                  className="text-button summary-card__link"
                  onClick={() => setScope(null)}
                >
                  ← ver todas
                </button>
              </div>
            ) : (
              <div className="summary-card__hint">clique numa verba para filtrar</div>
            )}
          </div>
          <SummaryItem label="Saldo" value={sum((b) => b.balance)} loading={loading} />
          <SummaryItem
            label="Depois de pagar tudo"
            value={sum((b) => b.balance_with_debt)}
            loading={loading}
          />
          <SummaryItem
            label="Falta pagar"
            value={sum((b) => b.committed)}
            loading={loading}
            neutral
          />
          <div className="summary-card__item">
            <div className="summary-card__label">Entra por mês</div>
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
      </div>

      <div className={`dashboard__row ${wallets.length > 0 ? "dashboard__row--wide" : ""}`}>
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
                title: "Verba",
                render: (_, r: { account: Account }) => (
                  <span className="budget-name">
                    <span className="dot" style={{ background: r.account.color }} />
                    {r.account.icon && <span>{r.account.icon}</span>}
                    <button
                      type="button"
                      className="text-button"
                      aria-pressed={r.account.id === scopeId}
                    >
                      {r.account.name}
                    </button>
                  </span>
                ),
              },
              {
                title: "Saldo",
                align: "right",
                render: (_, r: { account: Account; budget?: Budget }) =>
                  // A projected balance isn't made of what already happened.
                  futureTarget ? (
                    <Amount value={r.budget?.balance} />
                  ) : (
                    <BalanceStatement accountId={r.account.id}>
                      <Amount value={r.budget?.balance} />
                    </BalanceStatement>
                  ),
              },
              {
                title: "Depois de pagar tudo",
                align: "right",
                render: (_, r: { budget?: Budget }) => (
                  <Amount value={r.budget?.balance_with_debt} />
                ),
              },
              {
                title: "Por mês",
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
                  <Tooltip title="Quando o saldo depois de pagar tudo volta ao positivo de vez">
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
        {wallets.length > 0 && (
          <Card title="Carteiras" size="small" className="fill-card">
            {wallets.map((w) => {
              const held = (
                walletBalances.find((b) => b.account_id === w.id)?.currencies ?? []
              ).filter((c) => Number(c.balance) !== 0);
              return (
                <div key={w.id} className="wallet-line">
                  <div className="wallet-line__name">{w.name}</div>
                  {held.length === 0 ? (
                    <div className="muted">vazia</div>
                  ) : (
                    held.map((c) => (
                      <div key={c.currency} className="wallet-line__row">
                        <b className="num">{formatCurrency(c.balance, c.currency)}</b>
                        {c.currency !== "BRL" && (
                          <span className="muted num">custou {formatMoney(c.cost)}</span>
                        )}
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </Card>
        )}
      </div>

      <div className={`dashboard__row ${futureMonth ? "dashboard__row--3" : "dashboard__row--4"}`}>
        {futureMonth ? (
          <FutureMonthCards month={futureMonth} scopeId={scopeId} />
        ) : (
          <>
            <CashFlowCard accountId={scopeId} dateFrom={periodFrom} dateTo={periodTo} />
            <ExpensesStructureCard
              accountId={scopeId}
              dateFrom={periodFrom}
              dateTo={periodTo}
              compare={period.granularity === "months"}
            />
          </>
        )}
        <Card title="Compromissos futuros" size="small" className="fill-card">
          {commitmentsQuery.isLoading ? (
            <Skeleton active />
          ) : commitments.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nada a pagar pela frente" />
          ) : (
            commitments.map((item) => (
              <div
                key={item.id}
                className="mini-row mini-row--link"
                onClick={() =>
                  item.transaction
                    ? setEditing(item.transaction)
                    : navigate("/recurring", { state: { open: item.recurrenceId } })
                }
              >
                <div style={{ minWidth: 0 }}>
                  <div className="mini-row__title">
                    <button type="button" className="text-button">
                      {item.note || "Sem nota"}
                    </button>
                  </div>
                  <div className="mini-row__meta">
                    {dayjs(item.date).format("DD [de] MMM")}
                    {!scopeId && ` · ${accountName.get(item.accountId) ?? ""}`}
                    {item.recurrenceId && " · recorrente"}
                  </div>
                </div>
                <span className="mini-row__amount">{formatMoney(item.amount)}</span>
              </div>
            ))
          )}
        </Card>
        {!futureMonth && <LastTransactionsCard accountId={scopeId} />}
      </div>
      <TransactionEditor transaction={editing} onClose={() => setEditing(null)} />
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

/** A future month instead of the realized cards: what lands in the scope
 * (budgets, estimated yield), what leaves (bills, installments) and the
 * planned items, from /dashboard/future. */
function FutureMonthCards({ month, scopeId }: { month: FutureMonth; scopeId: string | null }) {
  const { accounts } = useAccounts();
  const name = new Map(accounts.map((a) => [a.id, a.name]));
  const rows = month.accounts.filter((a) => !scopeId || a.account_id === scopeId);
  const add = (pick: (r: (typeof rows)[number]) => string) =>
    rows.reduce((t, r) => t + Number(pick(r)), 0);
  const planned = rows.flatMap((r) =>
    r.planned.map((p) => ({ ...p, account: name.get(r.account_id) ?? "" })),
  );
  const plannedNet = planned.reduce((t, p) => t + Number(p.amount), 0);
  const line = (label: string, value: number) => (
    <div className="mini-row">
      <span className="mini-row__title">{label}</span>
      <span className="mini-row__amount" style={value < 0 ? { color: "#dc2626" } : undefined}>
        {formatMoney(value)}
      </span>
    </div>
  );
  return (
    <>
      <Card title={`Previsto em ${formatMonth(month.month)}`} size="small" className="fill-card">
        {month.salary != null && line("Salário do mês", Number(month.salary))}
        {line(
          "Valor mensal que entra",
          add((r) => r.allocation),
        )}
        {add((r) => r.yield_amount) > 0 &&
          line(
            "Rendimento estimado",
            add((r) => r.yield_amount),
          )}
        {line(
          "Contas e parcelas",
          add((r) => r.flows),
        )}
        {add((r) => r.limits) < 0 &&
          line(
            "Gasto previsto nos limites",
            add((r) => r.limits),
          )}
        {planned.length > 0 && line("Planejados", plannedNet)}
      </Card>
      <Card title="Planejados no mês" size="small" className="fill-card">
        {planned.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nada planejado para este mês" />
        ) : (
          planned.map((p) => (
            <div key={`${p.planned_id}-${p.date}`} className="mini-row">
              <div style={{ minWidth: 0 }}>
                <div className="mini-row__title">{p.description}</div>
                <div className="mini-row__meta">
                  {dayjs(p.date).format("DD [de] MMM")} · {p.account}
                </div>
              </div>
              <span
                className="mini-row__amount"
                style={Number(p.amount) > 0 ? { color: "#16a34a" } : undefined}
              >
                {Number(p.amount) > 0 ? "+" : "−"}
                {formatMoney(Math.abs(Number(p.amount)))}
              </span>
            </div>
          ))
        )}
      </Card>
    </>
  );
}
