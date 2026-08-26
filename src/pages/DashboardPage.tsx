import { useQuery } from "@tanstack/react-query";
import { Card, Col, Empty, Listy, Row, Spin, Statistic, Tag, Typography } from "antd";
import { Line } from "@ant-design/plots";
import dayjs from "dayjs";
import { dashboardApi } from "../api/dashboard";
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

  const balanceQuery = useQuery({
    queryKey: ["dashboard", "balance", selectedAccountId],
    queryFn: () => dashboardApi.balance(selectedAccountId!),
    enabled: !!selectedAccountId,
  });

  const projectionQuery = useQuery({
    queryKey: ["dashboard", "projection", selectedAccountId],
    queryFn: () => dashboardApi.projection(selectedAccountId!, 6),
    enabled: !!selectedAccountId,
  });

  const committedQuery = useQuery({
    queryKey: ["dashboard", "committed-total", selectedAccountId],
    queryFn: () => dashboardApi.committedTotal(selectedAccountId!),
    enabled: !!selectedAccountId,
  });

  const commitmentsQuery = useQuery({
    queryKey: ["dashboard", "commitments", selectedAccountId],
    queryFn: () => dashboardApi.commitments(selectedAccountId!),
    enabled: !!selectedAccountId,
  });

  if (!selectedAccountId) {
    return (
      <div>
        <Typography.Title level={3}>Dashboard</Typography.Title>
        <Empty description="Crie uma conta para começar" />
      </div>
    );
  }

  const chartData = (projectionQuery.data?.projection ?? []).map((point) => ({
    month: dayjs(`${point.month}-01`).format("MMM/YY"),
    balance: Number(point.balance),
  }));

  return (
    <div>
      <Typography.Title level={3} style={{ marginBottom: 16 }}>
        Dashboard
      </Typography.Title>

      <AccountsOverview />

      <Row gutter={12} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card size="small">
            <Statistic
              title="Saldo atual"
              value={balanceQuery.data ? formatMoney(balanceQuery.data.balance) : "—"}
              loading={balanceQuery.isLoading}
              styles={{ content: { fontSize: 18 }, title: { fontSize: 12 } }}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small">
            <Statistic
              title="Comprometido em parcelas futuras"
              value={committedQuery.data ? formatMoney(committedQuery.data.total) : "—"}
              loading={committedQuery.isLoading}
              styles={{ content: { fontSize: 18 }, title: { fontSize: 12 } }}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small">
            <Statistic
              title="Parcelas pendentes"
              value={commitmentsQuery.data?.items.length ?? 0}
              loading={commitmentsQuery.isLoading}
              styles={{ content: { fontSize: 18 }, title: { fontSize: 12 } }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={8}>
          <CashFlowCard accountId={selectedAccountId} dateFrom={periodFrom} dateTo={periodTo} />
        </Col>
        <Col span={16}>
          <ExpensesStructureCard
            accountId={selectedAccountId}
            dateFrom={periodFrom}
            dateTo={periodTo}
          />
        </Col>
      </Row>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={14}>
          <Card title="Saldo projetado">
            {projectionQuery.isLoading ? (
              <Spin />
            ) : (
              <Line
                data={chartData}
                xField="month"
                yField="balance"
                height={280}
                point={{ shapeField: "circle", sizeField: 4 }}
                axis={{ y: { labelFormatter: (v: number) => formatMoney(v) } }}
                tooltip={{
                  items: [{ channel: "y", valueFormatter: (v: number) => formatMoney(v) }],
                }}
              />
            )}
          </Card>
        </Col>
        <Col span={10}>
          <Card title="Compromissos futuros">
            {commitmentsQuery.isLoading ? (
              <Spin />
            ) : (commitmentsQuery.data?.items.length ?? 0) === 0 ? (
              <Empty description="Nenhuma parcela pendente" />
            ) : (
              <Listy
                items={commitmentsQuery.data!.items}
                rowKey="id"
                itemRender={(item) => (
                  <Row
                    justify="space-between"
                    align="middle"
                    style={{ padding: "8px 0", borderBottom: "1px solid #f0f0f0" }}
                  >
                    <div>
                      <div>{item.note}</div>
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

      <Row gutter={16}>
        <Col span={24}>
          <LastTransactionsCard accountId={selectedAccountId} />
        </Col>
      </Row>
    </div>
  );
}
