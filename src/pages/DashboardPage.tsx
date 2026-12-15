import { useQuery } from "@tanstack/react-query";
import { Card, Col, Empty, Listy, Row, Space, Spin, Statistic, Tag, Typography } from "antd";
import { Line } from "@ant-design/plots";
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
import { formatMoney } from "../components/Money";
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
        <Typography.Title level={3}>Dashboard</Typography.Title>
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

  // Shared height per row so its cards line up evenly — each card's own
  // body scrolls internally (see CashFlowCard/ExpensesStructureCard/
  // LastTransactionsCard and the two inline Cards below) rather than
  // growing past this, which is what keeps the whole Dashboard fitting in
  // one screen with no page-level scroll.
  const topRowHeight = 205;
  const bottomRowHeight = 245;
  const fillCardStyle = { height: "100%", display: "flex", flexDirection: "column" as const };
  const fillBodyStyle = { flex: 1, overflowY: "auto" as const, minHeight: 0 };

  return (
    <div>
      <Typography.Title level={5} style={{ marginBottom: 6 }}>
        Dashboard
      </Typography.Title>

      <AccountsOverview />

      <Row gutter={12} style={{ marginBottom: 8 }}>
        <Col span={6}>
          <Card size="small" style={{ height: "100%" }}>
            <Statistic
              title="Saldo atual"
              value={budget ? formatMoney(budget.balance) : "—"}
              loading={budgetsQuery.isLoading}
              styles={{
                content: { fontSize: 16, color: negative(budget?.balance) },
                title: { fontSize: 11 },
              }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" style={{ height: "100%" }}>
            <Statistic
              title="Saldo com devedor"
              value={budget ? formatMoney(budget.balance_with_debt) : "—"}
              loading={budgetsQuery.isLoading}
              styles={{
                content: { fontSize: 16, color: negative(budget?.balance_with_debt) },
                title: { fontSize: 11 },
              }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" style={{ height: "100%" }}>
            <Statistic
              title="Comprometido (despesas futuras)"
              value={budget ? formatMoney(budget.committed) : "—"}
              loading={budgetsQuery.isLoading}
              styles={{ content: { fontSize: 16 }, title: { fontSize: 11 } }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" style={{ height: "100%" }} loading={budgetsQuery.isLoading}>
            <div style={{ fontSize: 11, color: "rgba(0,0,0,0.45)", marginBottom: 4 }}>
              {budget && Number(budget.monthly_amount) > 0
                ? `Verba de ${formatMoney(budget.monthly_amount)}/mês`
                : "Sem verba mensal"}
              {budget && Number(budget.recurring_monthly) !== 0 && (
                <>
                  {" · "}
                  {Number(budget.recurring_monthly) < 0 ? "contas fixas " : "receitas fixas "}
                  {formatMoney(Math.abs(Number(budget.recurring_monthly)))}/mês
                </>
              )}
            </div>
            {budget &&
            budget.recovery.status === "positive" &&
            budget.recovery_with_debt.status === "positive" ? (
              <Tag color="green">Tudo no positivo</Tag>
            ) : (
              budget && (
                <Space size={4} wrap>
                  <RecoveryTag recovery={budget.recovery} label="Saldo positivo em" />
                  <RecoveryTag recovery={budget.recovery_with_debt} label="Sem dívidas em" />
                </Space>
              )
            )}
          </Card>
        </Col>
      </Row>

      <Row gutter={16} style={{ height: topRowHeight, marginBottom: 8 }}>
        <Col span={8} style={{ height: "100%" }}>
          <CashFlowCard
            accountId={selectedAccountId}
            dateFrom={periodFrom}
            dateTo={periodTo}
            style={{ height: "100%" }}
          />
        </Col>
        <Col span={8} style={{ height: "100%" }}>
          <LastTransactionsCard accountId={selectedAccountId} style={{ height: "100%" }} />
        </Col>
        <Col span={8} style={{ height: "100%" }}>
          <Card
            title="Compromissos futuros"
            size="small"
            style={fillCardStyle}
            styles={{ body: fillBodyStyle }}
          >
            {commitmentsQuery.isLoading ? (
              <Spin />
            ) : commitments.length === 0 ? (
              <Empty description="Nenhum compromisso futuro" />
            ) : (
              <Listy
                items={commitments}
                rowKey="id"
                itemRender={(item) => (
                  <Row
                    justify="space-between"
                    align="middle"
                    style={{ padding: "6px 0", borderBottom: "1px solid #f0f0f0" }}
                  >
                    <div>
                      <div>
                        {item.note} {item.recurring && <Tag color="cyan">Recorrente</Tag>}
                      </div>
                      <div style={{ color: "rgba(0,0,0,0.45)", fontSize: 12 }}>
                        {dayjs(item.date).format("DD/MM/YYYY")}
                      </div>
                    </div>
                    <Tag color="orange">{formatMoney(item.amount)}</Tag>
                  </Row>
                )}
              />
            )}
          </Card>
        </Col>
      </Row>

      <Row gutter={16} style={{ height: bottomRowHeight }}>
        <Col span={10} style={{ height: "100%" }}>
          <ExpensesStructureCard
            accountId={selectedAccountId}
            dateFrom={periodFrom}
            dateTo={periodTo}
            style={{ height: "100%" }}
          />
        </Col>
        <Col span={14} style={{ height: "100%" }}>
          <Card
            title="Saldo projetado"
            size="small"
            style={fillCardStyle}
            styles={{ body: fillBodyStyle }}
          >
            {projectionQuery.isLoading ? (
              <Spin />
            ) : (
              <Line
                data={chartData}
                xField="month"
                yField="balance"
                colorField="series"
                height={185}
                point={{ shapeField: "circle", sizeField: 4 }}
                axis={{ y: { labelFormatter: (v: number) => formatMoney(v) } }}
                tooltip={{
                  items: [{ channel: "y", valueFormatter: (v: number) => formatMoney(v) }],
                }}
              />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}

const negative = (value: string | undefined) =>
  value !== undefined && Number(value) < 0 ? "#cf1322" : undefined;
