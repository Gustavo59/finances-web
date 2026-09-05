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
        <Col span={8}>
          <Card size="small">
            <Statistic
              title="Saldo atual"
              value={balanceQuery.data ? formatMoney(balanceQuery.data.balance) : "—"}
              loading={balanceQuery.isLoading}
              styles={{ content: { fontSize: 16 }, title: { fontSize: 11 } }}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small">
            <Statistic
              title="Comprometido em parcelas futuras"
              value={committedQuery.data ? formatMoney(committedQuery.data.total) : "—"}
              loading={committedQuery.isLoading}
              styles={{ content: { fontSize: 16 }, title: { fontSize: 11 } }}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small">
            <Statistic
              title="Parcelas pendentes"
              value={commitmentsQuery.data?.items.length ?? 0}
              loading={commitmentsQuery.isLoading}
              styles={{ content: { fontSize: 16 }, title: { fontSize: 11 } }}
            />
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
                    style={{ padding: "6px 0", borderBottom: "1px solid #f0f0f0" }}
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
