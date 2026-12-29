import { Suspense, useEffect, useId, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Segmented,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  message,
} from "antd";
import { Select } from "../components/Select";
import { CheckOutlined, DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { Line } from "../components/charts";
import dayjs, { type Dayjs } from "dayjs";
import { planningApi } from "../api/planning";
import type { FutureMonth, PlannedItem, TransactionDirection } from "../api/types";
import { useFutureAccounts } from "../hooks/useFutureAccounts";
import { useSubmitOnce } from "../hooks/useSubmitOnce";
import { useAccounts } from "../context/AccountContext";
import { PageHeader } from "../components/PageHeader";
import { formatMoney, formatMoneyCompact } from "../components/Money";
import { formatMonth } from "../utils/budgets";

const HORIZONS = [
  { label: "1 ano", value: 12 },
  { label: "2 anos", value: 24 },
  { label: "3 anos", value: 36 },
  { label: "5 anos", value: 60 },
  { label: "10 anos", value: 120 },
];
/** What this browser had picked before the choice was kept on the server: goes there once. */
const OLD_HIDDEN_KEY = "future-hidden-accounts-v2";

const SHADES = ["#0f172a", "#475569", "#94a3b8", "#cbd5e1", "#64748b", "#1e293b"];

interface PlannedFormValues {
  account_id: string;
  direction: TransactionDirection;
  description: string;
  amount: number;
  date: Dayjs;
  yearly: boolean;
}

/**
 * "Futuro": every account month by month ahead (verbas, salary, recurring
 * bills, installments, estimated yield and planned items, from
 * /dashboard/future), the planned items themselves, and "dá pra fazer?": can
 * a given expense come out of a budget in a given month without leaving it
 * negative at any point after?
 */
export function FuturePage() {
  const { accounts } = useAccounts();
  const [horizon, setHorizon] = useState(24);
  const [editing, setEditing] = useState<PlannedItem | "new" | null>(null);
  const [confirming, setConfirming] = useState<PlannedItem | null>(null);
  const [form] = Form.useForm<PlannedFormValues>();
  // So the modal's button, outside the form, submits it, and Enter with it.
  const formId = useId();
  const once = useSubmitOnce(editing !== null);

  const futureQuery = useQuery({
    queryKey: ["dashboard", "future", horizon],
    queryFn: () => planningApi.future(horizon),
  });
  const plannedQuery = useQuery({ queryKey: ["planned"], queryFn: planningApi.planned });
  const months = futureQuery.data ?? [];
  // Soonest next occurrence first; the ones that already happened (one-offs) at the end.
  const planned = [...(plannedQuery.data ?? [])].sort((a, b) =>
    (a.next_date ?? "9999").localeCompare(b.next_date ?? "9999"),
  );
  const accountName = new Map(accounts.map((a) => [a.id, a.name]));
  const remainderId = accounts.find((a) => a.receives_remainder)?.id;
  // Which budgets the view shows: the user's pick, also in Configurações.
  const { mutate: show } = useFutureAccounts();
  const hiddenIds = accounts.filter((a) => !a.in_future).map((a) => a.id);
  const setHidden = (ids: string[]) => {
    const changes = accounts
      .filter((a) => a.in_future === ids.includes(a.id))
      .map((a) => ({ id: a.id, in_future: !a.in_future }));
    if (changes.length > 0) show(changes);
  };
  useEffect(() => {
    const saved = localStorage.getItem(OLD_HIDDEN_KEY);
    if (!saved || accounts.length === 0) return;
    localStorage.removeItem(OLD_HIDDEN_KEY);
    setHidden(JSON.parse(saved) as string[]);
    // Once, as soon as the verbas are there.
  }, [accounts.length]);
  const shown = accounts.filter((a) => !hiddenIds.includes(a.id));
  const shownIds = new Set(shown.map((a) => a.id));
  const visibleMonths = months.map((m) => {
    const rows = m.accounts.filter((a) => shownIds.has(a.account_id));
    return {
      ...m,
      accounts: rows,
      total_balance: String(rows.reduce((t, a) => t + Number(a.balance), 0)),
    };
  });

  const open = (item: PlannedItem | "new") => {
    form.resetFields();
    form.setFieldsValue(
      item === "new"
        ? {
            account_id: remainderId ?? accounts[0]?.id,
            direction: "expense",
            yearly: false,
            date: dayjs().add(1, "month"),
          }
        : {
            account_id: item.account_id,
            direction: item.direction,
            description: item.description,
            amount: Number(item.amount),
            date: dayjs(item.date),
            yearly: item.yearly,
          },
    );
    setEditing(item);
  };

  const saveMutation = useMutation({
    mutationFn: (values: PlannedFormValues) => {
      const body = {
        direction: values.direction,
        description: values.description.trim(),
        amount: values.amount.toFixed(2),
        date: values.date.format("YYYY-MM-DD"),
        yearly: values.yearly,
      };
      return editing === "new"
        ? planningApi.createPlanned({ ...body, account_id: values.account_id })
        : planningApi.updatePlanned(editing!.id, body);
    },
    onSuccess: () => {
      setEditing(null);
    },
  });
  const removeMutation = useMutation({ mutationFn: planningApi.removePlanned });

  const chartData = useMemo(
    () =>
      visibleMonths.flatMap((m) =>
        m.accounts.map((a) => ({
          month: formatMonth(m.month),
          account: accountName.get(a.account_id) ?? "",
          balance: Number(a.balance),
        })),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [months, accounts, hiddenIds.join()],
  );

  const columns = [
    {
      title: "Mês",
      dataIndex: "month",
      fixed: "left" as const,
      width: 90,
      render: (m: string) => <b>{formatMonth(m)}</b>,
    },
    {
      title: "Salário",
      align: "right" as const,
      width: 120,
      render: (_: unknown, m: FutureMonth) =>
        m.salary == null ? (
          <span className="muted">—</span>
        ) : (
          <span className="num">{formatMoney(m.salary)}</span>
        ),
    },
    ...shown.map((account) => ({
      title: (
        <span className="budget-name">
          <span className="dot" style={{ background: account.color }} />
          {account.name}
        </span>
      ),
      align: "right" as const,
      render: (_: unknown, m: FutureMonth) => {
        const row = m.accounts.find((a) => a.account_id === account.id);
        if (!row) return null;
        const negative = Number(row.balance) < 0;
        return (
          <div>
            <Tooltip
              title={
                <div>
                  <div>Valor mensal: {formatMoney(row.allocation)}</div>
                  {Number(row.yield_amount) > 0 && (
                    <div>Rendimento: {formatMoney(row.yield_amount)}</div>
                  )}
                  {Number(row.flows) !== 0 && (
                    <div>Contas e parcelas: {formatMoney(row.flows)}</div>
                  )}
                  {Number(row.limits ?? 0) !== 0 && (
                    <div>Limites (gasto previsto): {formatMoney(row.limits)}</div>
                  )}
                  <div>Depois de pagar tudo: {formatMoney(row.balance_with_debt)}</div>
                </div>
              }
            >
              <span
                className="num"
                style={negative ? { color: "#dc2626", fontWeight: 600 } : undefined}
              >
                {formatMoney(row.balance)}
              </span>
            </Tooltip>
            {row.planned.map((p) => (
              <div key={`${p.planned_id}-${p.date}`} className="future-planned">
                {p.description} {Number(p.amount) > 0 ? "+" : "−"}
                {formatMoney(Math.abs(Number(p.amount)))}
              </div>
            ))}
          </div>
        );
      },
    })),
    {
      title: "Total",
      align: "right" as const,
      width: 130,
      render: (_: unknown, m: FutureMonth) => (
        <b className="num" style={Number(m.total_balance) < 0 ? { color: "#dc2626" } : undefined}>
          {formatMoney(m.total_balance)}
        </b>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Futuro"
        subtitle="Cada verba mês a mês: valor mensal, contas fixas, parcelas, rendimento estimado e os gastos e ganhos planejados. Planejados só entram na projeção — não viram dívida."
        actions={
          <>
            <Select
              mode="multiple"
              maxTagCount="responsive"
              placeholder="Verbas"
              aria-label="Verbas mostradas"
              value={shown.map((a) => a.id)}
              onChange={(ids: string[]) =>
                setHidden(accounts.filter((a) => !ids.includes(a.id)).map((a) => a.id))
              }
              options={accounts.map((a) => ({ value: a.id, label: a.name }))}
              style={{ minWidth: 220 }}
            />
            <Segmented
              options={HORIZONS}
              value={horizon}
              onChange={(v) => setHorizon(v as number)}
            />
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => open("new")}
              disabled={accounts.length === 0}
            >
              Planejar
            </Button>
          </>
        }
      />

      <div className="future-top">
        <Simulator
          months={visibleMonths}
          accounts={shown}
          defaultAccount={remainderId ?? shown[0]?.id}
        />
        <Card
          title="Saldo projetado por verba"
          size="small"
          className="fill-card"
          styles={{ body: { height: 260 } }}
        >
          {months.length > 0 && (
            <Suspense fallback={null}>
              <Line
                data={chartData}
                xField="month"
                yField="balance"
                colorField="account"
                autoFit
                scale={{ color: { range: SHADES } }}
                style={{ lineWidth: 2 }}
                axis={{
                  y: {
                    labelFormatter: (v: number) => formatMoneyCompact(v),
                    grid: true,
                    gridLineDash: [3, 3],
                  },
                  x: { line: false, tick: false, labelAutoHide: true },
                }}
                legend={{ color: { position: "top", layout: { justifyContent: "flex-end" } } }}
                tooltip={{
                  items: [{ channel: "y", valueFormatter: (v: number) => formatMoney(v) }],
                }}
              />
            </Suspense>
          )}
        </Card>
      </div>

      <Card title="Planejados" size="small" style={{ marginBottom: 12 }}>
        {planned.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Nada planejado — viagens, mudança, 13º, PPR… clique em Planejar"
          />
        ) : (
          planned.map((item) => (
            <div key={item.id} className="mini-row">
              <div style={{ minWidth: 0 }}>
                <div className="mini-row__title">
                  {item.description} {item.yearly && <Tag bordered={false}>todo ano</Tag>}
                </div>
                <div className="mini-row__meta">
                  {item.next_date
                    ? `${item.yearly ? "próximo" : "em"} ${dayjs(item.next_date).format("DD/MM/YYYY")}`
                    : `aconteceu em ${dayjs(item.confirmed_through ?? item.date).format("DD/MM/YYYY")}`}{" "}
                  · {accountName.get(item.account_id)}
                  {item.yearly &&
                    item.confirmed_through &&
                    ` · último ${item.direction === "income" ? "recebido" : "pago"} em ${dayjs(item.confirmed_through).format("DD/MM/YYYY")}`}
                </div>
              </div>
              <Space size={4}>
                <span
                  className="mini-row__amount"
                  style={item.direction === "income" ? { color: "#16a34a" } : undefined}
                >
                  {item.direction === "income" ? "+" : "−"}
                  {formatMoney(item.amount)}
                </span>
                {item.next_date && (
                  <Tooltip title="Aconteceu: vira transação, com o valor e o dia de verdade">
                    <Button
                      type="text"
                      size="small"
                      icon={<CheckOutlined />}
                      aria-label={`Confirmar ${item.description}`}
                      onClick={() => setConfirming(item)}
                    />
                  </Tooltip>
                )}
                <Button type="text" size="small" onClick={() => open(item)}>
                  Editar
                </Button>
                <Popconfirm
                  title="Excluir planejado?"
                  onConfirm={() => removeMutation.mutate(item.id)}
                >
                  <Button
                    type="text"
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    aria-label={`Excluir ${item.description}`}
                  />
                </Popconfirm>
              </Space>
            </div>
          ))
        )}
      </Card>

      <Card title="Mês a mês" size="small" styles={{ body: { padding: 0 } }}>
        <Table
          size="small"
          rowKey="month"
          loading={futureQuery.isLoading}
          dataSource={visibleMonths}
          columns={columns}
          pagination={false}
          scroll={{ x: "max-content", y: 520 }}
          sticky
        />
      </Card>

      <ConfirmPlannedModal
        item={confirming}
        accountName={accountName.get(confirming?.account_id ?? "") ?? "a verba"}
        onClose={() => setConfirming(null)}
      />

      <Modal
        title={editing === "new" ? "Novo planejado" : "Editar planejado"}
        open={editing !== null}
        onCancel={() => setEditing(null)}
        okButtonProps={{ htmlType: "submit", form: formId }}
        confirmLoading={saveMutation.isPending}
      >
        <Form
          id={formId}
          form={form}
          layout="vertical"
          onFinish={(values) =>
            once.start() && saveMutation.mutate(values, { onError: once.release })
          }
        >
          <Form.Item name="direction">
            <Segmented<TransactionDirection>
              block
              options={[
                { label: "Gasto planejado", value: "expense" },
                { label: "Ganho previsto", value: "income" },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="description"
            label="Descrição"
            rules={[{ required: true, whitespace: true }]}
          >
            <Input placeholder="Ex: Viagem para o Japão, PPR, entrada do apê" />
          </Form.Item>
          <Space size={12} align="start">
            <Form.Item name="amount" label="Valor" rules={[{ required: true }]}>
              <InputNumber<number>
                min={0.01}
                step={100}
                precision={2}
                prefix="R$"
                decimalSeparator=","
                style={{ width: 180 }}
              />
            </Form.Item>
            <Form.Item name="date" label="Data" rules={[{ required: true }]}>
              <DatePicker format="DD/MM/YYYY" allowClear={false} />
            </Form.Item>
          </Space>
          <Form.Item name="account_id" label="Verba" rules={[{ required: true }]}>
            <Select
              disabled={editing !== "new"}
              options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            />
          </Form.Item>
          <Form.Item
            name="yearly"
            label="Repete todo ano"
            valuePropName="checked"
            tooltip="Para 13º, PPR, IPVA… cai no mesmo dia todo ano."
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

/** "Aconteceu": the planned item becomes a real transaction with what was
 * really paid (or received) and the day it happened. It starts with the
 * planned amount, and today when the planned day is still ahead. */
function ConfirmPlannedModal({
  item,
  accountName,
  onClose,
}: {
  item: PlannedItem | null;
  accountName: string;
  onClose: () => void;
}) {
  const [form] = Form.useForm<{ amount: number; date: Dayjs }>();
  const formId = useId();
  const once = useSubmitOnce(item !== null);
  // Kept while the modal closes.
  const [last, setLast] = useState(item);
  if (item && item !== last) setLast(item);
  const planned = last?.next_date ? dayjs(last.next_date) : null;
  const income = last?.direction === "income";

  const confirm = useMutation({
    mutationFn: (values: { amount: number; date: Dayjs }) =>
      planningApi.confirmPlanned(last!.id, {
        amount: values.amount.toFixed(2),
        date: values.date.format("YYYY-MM-DD"),
      }),
    onSuccess: (t) => {
      message.success(`Lançado em ${accountName}: ${t.note}, ${formatMoney(t.amount)}`);
      onClose();
    },
  });

  return (
    <Modal
      title={`${last?.description ?? ""} aconteceu`}
      open={item !== null}
      onCancel={onClose}
      okButtonProps={{ htmlType: "submit", form: formId }}
      okText="Lançar"
      confirmLoading={confirm.isPending}
      destroyOnHidden
      width={440}
    >
      {last && planned && (
        <Form
          id={formId}
          form={form}
          // Each item starts from its own plan, not from what the last one had.
          preserve={false}
          layout="vertical"
          className="tx-form"
          requiredMark={false}
          initialValues={{
            amount: Number(last.amount),
            date: planned.isAfter(dayjs(), "day") ? dayjs() : planned,
          }}
          onFinish={(values) => once.start() && confirm.mutate(values, { onError: once.release })}
        >
          <p className="muted" style={{ marginTop: 0 }}>
            Previsto: {formatMoney(last.amount)} em {planned.format("DD/MM/YYYY")}. Vira transação
            em {accountName} e sai da projeção.
          </p>
          <Space size={16} align="start">
            <Form.Item
              name="amount"
              label={income ? "Quanto entrou" : "Quanto custou"}
              rules={[{ required: true, message: "Informe o valor" }]}
            >
              <InputNumber<number>
                autoFocus
                min={0.01}
                precision={2}
                prefix="R$"
                decimalSeparator=","
                style={{ width: 180 }}
              />
            </Form.Item>
            <Form.Item name="date" label="Dia" rules={[{ required: true }]}>
              <DatePicker format="DD/MM/YYYY" allowClear={false} />
            </Form.Item>
          </Space>
        </Form>
      )}
    </Modal>
  );
}

/** "Dá pra fazer?": take `amount` out of an account in a month and check every month after. */
function Simulator({
  months,
  accounts,
  defaultAccount,
}: {
  months: FutureMonth[];
  accounts: { id: string; name: string }[];
  defaultAccount?: string;
}) {
  const [accountId, setAccountId] = useState<string | undefined>(undefined);
  const [amount, setAmount] = useState<number | null>(null);
  const [month, setMonth] = useState<Dayjs>(dayjs().add(3, "month"));
  // One that is on screen: a hidden account has no balances here.
  const account = [accountId, defaultAccount, accounts[0]?.id].find((id) =>
    accounts.some((a) => a.id === id),
  );

  let result: React.ReactNode = null;
  if (account && amount && months.length > 0) {
    const series = months.map((m) => ({
      month: m.month,
      balance: Number(m.accounts.find((a) => a.account_id === account)?.balance ?? 0),
    }));
    const target = month.format("YYYY-MM");
    const start = series.findIndex((p) => p.month === target);
    // Lowest balance from month k to the end of the horizon, minus the expense.
    const worstFrom = (k: number) => {
      let low = { month: series[k].month, balance: series[k].balance };
      for (let j = k; j < series.length; j++) if (series[j].balance < low.balance) low = series[j];
      return { ...low, balance: low.balance - amount };
    };
    if (start === -1) {
      result = <Alert type="info" showIcon message="Escolha um mês dentro do horizonte acima." />;
    } else {
      const worst = worstFrom(start);
      if (worst.balance >= 0) {
        result = (
          <Alert
            type="success"
            showIcon
            message={`Dá: depois do gasto, o menor saldo até ${formatMonth(series[series.length - 1].month)} fica em ${formatMoney(worst.balance)} (${formatMonth(worst.month)}).`}
          />
        );
      } else {
        let first = -1;
        for (let k = start + 1; k < series.length; k++) {
          if (worstFrom(k).balance >= 0) {
            first = k;
            break;
          }
        }
        result = (
          <Alert
            type="warning"
            showIcon
            message={`Em ${formatMonth(target)} não: a verba ficaria em ${formatMoney(worst.balance)} em ${formatMonth(worst.month)}.`}
            description={
              first === -1
                ? "Não cabe dentro do horizonte — aumente o horizonte ou o valor mensal da verba."
                : `Primeiro mês em que cabe: ${formatMonth(series[first].month)}.`
            }
          />
        );
      }
    }
  }

  return (
    <Card title="Dá pra fazer?" size="small" className="fill-card">
      <Space orientation="vertical" size={10} style={{ width: "100%" }}>
        <Space wrap>
          <Select
            aria-label="Verba"
            value={account}
            onChange={setAccountId}
            options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            style={{ width: 150 }}
          />
          <InputNumber<number>
            min={0.01}
            step={500}
            precision={2}
            prefix="R$"
            decimalSeparator=","
            placeholder="Valor"
            value={amount}
            onChange={setAmount}
            style={{ width: 160 }}
          />
          <DatePicker
            picker="month"
            format="MMM/YYYY"
            allowClear={false}
            value={month}
            onChange={(v) => v && setMonth(v)}
          />
        </Space>
        {result ?? (
          <span className="muted">
            Ex.: uma viagem de R$ 22.000 no Pessoal em abril — eu olho se ela continua no positivo
            em todos os meses depois.
          </span>
        )}
      </Space>
    </Card>
  );
}
