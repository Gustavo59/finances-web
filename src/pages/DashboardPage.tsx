import { useQuery } from "@tanstack/react-query";
import { Card, Empty, Skeleton, Space, Tag, Tooltip } from "antd";
import { Line } from "@ant-design/plots";
import {
  CalendarOutlined,
  ClockCircleOutlined,
  RiseOutlined,
  SafetyCertificateOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { budgetsApi } from "../api/budgets";
import { dashboardApi } from "../api/dashboard";
import { recurrencesApi } from "../api/recurrences";
import { RecoveryTag } from "../components/BudgetBits";
import { useAccounts } from "../context/AccountContext";
import { AccountsOverview } from "../components/AccountsOverview";
import { CashFlowCard } from "../components/CashFlowCard";
import { ExpensesStructureCard } from "../components/ExpensesStructureCard";
import { LastTransactionsCard } from "../components/LastTransactionsCard";
import { PageHeader } from "../components/PageHeader";
import { formatMoney, formatMoneyCompact } from "../components/Money";
import { getPeriodRange, type Period } from "../components/PeriodSelector";

export function DashboardPage({ period }: { period: Period }) {
  const { selectedAccountId } = useAccounts();
  const periodRange = getPeriodRange(period);
  const periodFrom = periodRange.from.format("YYYY-MM-DD");
  const periodTo = periodRange.to.format("YYYY-MM-DD");

  const budgetsQuery = useQuery({
    queryKey: ["dashboard", "budgets"],
    queryFn: budgetsApi.overview,
  });
  const budget = budgetsQuery.data?.budgets.find((b) => b.account_id === selectedAccountId);

  const projectionQuery = useQuery({
    queryKey: ["dashboard", "projection", selectedAccountId],
    queryFn: () => dashboardApi.projection(selectedAccountId!, 6),
    enabled: !!selectedAccountId,
  });

  const commitmentsQuery = useQuery({
    queryKey: ["dashboard", "commitments", selectedAccountId],
    queryFn: () => dashboardApi.commitments(selectedAccountId!),
    enabled: !!selectedAccountId,
  });

  // This month's recurring bills not launched yet are committed too (the
  // API counts them); they only exist as recurrences, so list them from there.
  const recurrencesQuery = useQuery({ queryKey: ["recurrences"], queryFn: recurrencesApi.list });
  const monthEnd = dayjs().endOf("month").format("YYYY-MM-DD");
  const commitments = [
    ...(commitmentsQuery.data?.items ?? []).map((t) => ({
      id: t.id,
      note: t.note,
      date: t.date,
      amount: t.amount,
      recurring: false,
    })),
    ...(recurrencesQuery.data ?? [])
      .filter(
        (r) =>
          r.account_id === selectedAccountId &&
          r.direction === "expense" &&
          r.next_date &&
          r.next_date <= monthEnd,
      )
      .map((r) => ({
        id: `rec-${r.id}`,
        note: r.description,
        date: r.next_date!,
        amount: r.amount,
        recurring: true,
      })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  if (!selectedAccountId) {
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
  const allPositive =
    budget &&
    budget.recovery.status === "positive" &&
    budget.recovery_with_debt.status === "positive";

  return (
    <div className="dashboard">
      <AccountsOverview />

      <Card size="small" className="summary-card">
        <SummaryItem
          icon={<WalletOutlined />}
          label="Saldo atual"
          value={budget?.balance}
          loading={loading}
          hint="verbas recebidas + transações até hoje"
        />
        <SummaryItem
          icon={<SafetyCertificateOutlined />}
          label="Saldo com devedor"
          value={budget?.balance_with_debt}
          loading={loading}
          hint="descontando todas as despesas futuras"
        />
        <SummaryItem
          icon={<ClockCircleOutlined />}
          label="Comprometido"
          value={budget?.committed}
          loading={loading}
          neutral
          hint="parcelas, agendadas e contas do mês"
        />
        <div className="summary-card__item">
          <div className="summary-card__label">
            <CalendarOutlined /> Verba
          </div>
          {loading ? (
            <Skeleton.Input active size="small" />
          ) : (
            <>
              <div style={{ fontWeight: 600, marginTop: 4 }}>
                {budget && Number(budget.monthly_amount) > 0
                  ? `${formatMoney(budget.monthly_amount)}/mês`
                  : "Sem verba mensal"}
              </div>
              {budget && Number(budget.recurring_monthly) !== 0 && (
                <div className="summary-card__hint">
                  {Number(budget.recurring_monthly) < 0 ? "contas fixas " : "receitas fixas "}
                  {formatMoney(Math.abs(Number(budget.recurring_monthly)))}/mês
                </div>
              )}
              <Space size={4} wrap style={{ marginTop: 6 }}>
                {allPositive ? (
                  <Tag color="green" bordered={false}>
                    Tudo no positivo
                  </Tag>
                ) : (
                  budget && (
                    <>
                      <RecoveryTag recovery={budget.recovery} label="Positivo em" />
                      <RecoveryTag recovery={budget.recovery_with_debt} label="Sem dívidas em" />
                    </>
                  )
                )}
              </Space>
            </>
          )}
        </div>
      </Card>

      <div className="dashboard__row dashboard__row--3">
        <CashFlowCard accountId={selectedAccountId} dateFrom={periodFrom} dateTo={periodTo} />
        <LastTransactionsCard accountId={selectedAccountId} />
        <Card title="Compromissos futuros" size="small" className="fill-card">
          {commitmentsQuery.isLoading ? (
            <Skeleton active />
          ) : commitments.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nada a pagar pela frente" />
          ) : (
            commitments.map((item) => (
              <div key={item.id} className="mini-row">
                <div style={{ minWidth: 0 }}>
                  <div className="mini-row__title">
                    {item.note}{" "}
                    {item.recurring && (
                      <Tag color="cyan" bordered={false}>
                        Recorrente
                      </Tag>
                    )}
                  </div>
                  <div className="mini-row__meta">{dayjs(item.date).format("DD [de] MMM")}</div>
                </div>
                <span className="mini-row__amount" style={{ color: "#d46b08" }}>
                  {formatMoney(item.amount)}
                </span>
              </div>
            ))
          )}
        </Card>
      </div>

      <div className="dashboard__row dashboard__row--2">
        <ExpensesStructureCard
          accountId={selectedAccountId}
          dateFrom={periodFrom}
          dateTo={periodTo}
        />
        <Card
          title={
            <span>
              <RiseOutlined /> Saldo projetado
            </span>
          }
          extra={
            <Tooltip title="Fim de cada mês: verba, recorrentes e lançamentos futuros. 'Com devedor' desconta as despesas dos meses seguintes.">
              <span style={{ color: "#94a3b8", fontSize: 12 }}>próximos 6 meses</span>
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
                scale={{ color: { range: ["#1677ff", "#13c2c2"] } }}
                style={{ lineWidth: 2.5 }}
                point={{ shapeField: "circle", sizeField: 3 }}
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
    </div>
  );
}

function SummaryItem({
  icon,
  label,
  value,
  hint,
  loading,
  neutral,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | undefined;
  hint: string;
  loading: boolean;
  neutral?: boolean;
}) {
  const negative = !neutral && value !== undefined && Number(value) < 0;
  return (
    <div className="summary-card__item">
      <div className="summary-card__label">
        {icon} {label}
      </div>
      {loading ? (
        <Skeleton.Input active size="small" style={{ marginTop: 6 }} />
      ) : (
        <div className="summary-card__value" style={negative ? { color: "#dc2626" } : undefined}>
          {value !== undefined ? formatMoney(value) : "—"}
        </div>
      )}
      <div className="summary-card__hint">{hint}</div>
    </div>
  );
}
