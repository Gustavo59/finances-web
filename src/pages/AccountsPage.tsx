import { useMemo, useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Button,
  Card,
  ColorPicker,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Space,
  Switch,
  Table,
  Typography,
} from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { accountsApi } from "../api/accounts";
import { budgetsApi } from "../api/budgets";
import { planningApi } from "../api/planning";
import { recurrencesApi } from "../api/recurrences";
import { useAccounts } from "../context/AccountContext";
import { Money, formatMoney } from "../components/Money";
import { BalanceStatement } from "../components/BalanceStatement";
import { LimitsCard } from "../components/LimitsCard";
import { WalletsCard } from "../components/WalletsCard";
import { TransferModal, type TransferDefaults } from "../components/TransferModal";
import { allocationFor, formatMonth, recoveryText } from "../utils/budgets";
import { pickRandomAccountColor } from "../utils/colors";
import { monthlyShare } from "../utils/recurrence";
import type { Account } from "../api/types";

interface AccountFormValues {
  name: string;
  color: string;
  monthly_amount: number | null;
  start_month: Dayjs;
  receives_remainder: boolean;
  monthly_yield: number | null;
}

/** Accounts are the user's budgets ("verbas"): each one can get a monthly
 * amount, changed from a given month on (the months before keep theirs). */
export function AccountsPage() {
  const { accounts, isLoading } = useAccounts();
  const [editing, setEditing] = useState<Account | "new" | null>(null);
  const [form] = Form.useForm<AccountFormValues>();
  const [cover, setCover] = useState<TransferDefaults | null>(null);

  const overviewQuery = useQuery({
    queryKey: ["dashboard", "budgets"],
    queryFn: budgetsApi.overview,
  });
  const allocationsQuery = useQuery({ queryKey: ["allocations"], queryFn: budgetsApi.allocations });
  const allocations = useMemo(() => allocationsQuery.data ?? [], [allocationsQuery.data]);
  const budgets = new Map((overviewQuery.data?.budgets ?? []).map((b) => [b.account_id, b]));
  const recurrences =
    useQuery({ queryKey: ["recurrences"], queryFn: recurrencesApi.list }).data ?? [];
  const thisMonth = dayjs().startOf("month").format("YYYY-MM-DD");
  /** This month's allocation, or — when the budget only starts later — the first one ahead and its month. */
  const allocationNow = (accountId: string) => {
    const now = allocationFor(allocations, accountId, thisMonth);
    if (now > 0) return { amount: now, from: null as string | null };
    const next = allocations
      .filter(
        (a) => a.account_id === accountId && a.start_month > thisMonth && Number(a.amount) > 0,
      )
      .sort((x, y) => x.start_month.localeCompare(y.start_month))[0];
    return next ? { amount: Number(next.amount), from: next.start_month } : null;
  };
  /** Recurring bills of the account active this month, or in the first month any of them is. */
  const billsNow = (accountId: string) => {
    const own = recurrences.filter((r) => r.account_id === accountId && r.direction === "expense");
    if (own.length === 0) return null;
    const firstStart = own.map((r) => r.start_month).sort()[0];
    const month = firstStart > thisMonth ? firstStart : thisMonth;
    const active = own.filter(
      (r) => r.start_month <= month && (!r.end_month || r.end_month >= month),
    );
    const amount = active.reduce((t, r) => t + monthlyShare(r), 0);
    return amount > 0 ? { amount, from: month > thisMonth ? month : null } : null;
  };

  const open = (account: Account | "new") => {
    const month = dayjs().startOf("month");
    form.resetFields();
    if (account === "new") {
      form.setFieldsValue({
        color: pickRandomAccountColor(accounts.map((a) => a.color)),
        monthly_amount: null,
        start_month: month,
        receives_remainder: false,
        monthly_yield: null,
      });
    } else {
      form.setFieldsValue({
        name: account.name,
        color: account.color,
        monthly_amount: allocationFor(allocations, account.id, month.format("YYYY-MM-DD")) || null,
        start_month: month,
        receives_remainder: account.receives_remainder,
        monthly_yield: account.monthly_yield == null ? null : Number(account.monthly_yield),
      });
    }
    setEditing(account);
  };

  const saveMutation = useMutation({
    mutationFn: async (values: AccountFormValues) => {
      const body = {
        name: values.name.trim(),
        color: values.color,
        receives_remainder: values.receives_remainder,
        monthly_yield: values.monthly_yield == null ? null : values.monthly_yield.toFixed(3),
      };
      const account =
        editing === "new"
          ? await accountsApi.create({ ...body, icon: null, kind: "budget" })
          : await accountsApi.update(editing!.id, body);
      // The remainder account's budget comes from the salary, not from its own rows.
      if (values.receives_remainder) return;
      const startMonth = values.start_month.startOf("month").format("YYYY-MM-DD");
      const amount = values.monthly_amount ?? 0;
      const hasBudget = allocations.some((a) => a.account_id === account.id);
      // Only a real change from that month on becomes an allocation row, and only when
      // these fields were edited: a change just removed from the list must not come back.
      if (
        form.isFieldsTouched(["monthly_amount", "start_month", "receives_remainder"]) &&
        amount !== allocationFor(allocations, account.id, startMonth) &&
        (hasBudget || amount > 0)
      ) {
        await budgetsApi.setAllocation({
          account_id: account.id,
          start_month: startMonth,
          amount: amount.toFixed(2),
        });
      }
    },
    onSuccess: () => {
      setEditing(null);
    },
  });

  const removeMutation = useMutation({ mutationFn: accountsApi.remove });
  const removeAllocationMutation = useMutation({
    mutationFn: budgetsApi.removeAllocation,
  });

  const remainderOn = Form.useWatch("receives_remainder", form);
  const history =
    editing && editing !== "new" ? allocations.filter((a) => a.account_id === editing.id) : [];

  return (
    <div>
      <PageHeader
        title="Verbas"
        subtitle="Defina quanto entra por mês em cada verba e acompanhe saldo, dívidas e quando volta ao positivo."
        actions={
          <>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => open("new")}>
              Nova verba
            </Button>
          </>
        }
      />

      <SalaryCard />

      <Card
        size="small"
        title="Saldo de cada verba"
        className="accounts-card"
        styles={{ body: { padding: 0 } }}
        extra={
          <span className="muted" style={{ fontSize: 12 }}>
            saldo = valor mensal recebido até este mês + transações até hoje
          </span>
        }
      >
        <Table<Account>
          scroll={{ x: "max-content" }}
          size="middle"
          rowKey="id"
          loading={isLoading}
          dataSource={accounts}
          pagination={false}
          locale={{ emptyText: <Empty description="Nenhuma verba ainda" /> }}
          columns={[
            {
              title: "Verba",
              render: (_, account) => (
                <div className="account-cell">
                  <span className="dot" style={{ background: account.color }} />
                  <div style={{ minWidth: 0 }}>
                    <div className="account-cell__name">
                      {account.icon && <span>{account.icon} </span>}
                      {account.name}
                    </div>
                    <div className="account-cell__tags">
                      {account.receives_remainder && <span>recebe o restante do salário</span>}
                      {account.monthly_yield != null && Number(account.monthly_yield) > 0 && (
                        <span>
                          rende ~{Number(account.monthly_yield).toLocaleString("pt-BR")}% a.m.
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ),
            },
            {
              title: "Por mês",
              align: "right",
              width: 130,
              render: (_, account) => {
                if (account.receives_remainder) return <span className="muted">o restante</span>;
                const a = allocationNow(account.id);
                return a ? (
                  <div>
                    <span className="num">{formatMoney(a.amount)}</span>
                    {a.from && <div className="cell-hint">a partir de {formatMonth(a.from)}</div>}
                  </div>
                ) : (
                  <span className="muted">—</span>
                );
              },
            },
            {
              title: "Contas fixas/mês",
              align: "right",
              width: 140,
              render: (_, account) => {
                const bills = billsNow(account.id);
                return bills ? (
                  <div>
                    <span className="num">{formatMoney(bills.amount)}</span>
                    {bills.from && (
                      <div className="cell-hint">a partir de {formatMonth(bills.from)}</div>
                    )}
                  </div>
                ) : (
                  <span className="muted">—</span>
                );
              },
            },
            {
              title: "Saldo",
              align: "right",
              width: 140,
              render: (_, account) => {
                const b = budgets.get(account.id);
                return b ? (
                  <BalanceStatement accountId={account.id}>
                    <Money value={b.balance} colorize />
                  </BalanceStatement>
                ) : null;
              },
            },
            {
              title: "Depois de pagar tudo",
              align: "right",
              width: 170,
              render: (_, account) => {
                const b = budgets.get(account.id);
                return b ? <Money value={b.balance_with_debt} colorize /> : null;
              },
            },
            {
              title: "Sem dívidas em",
              align: "right",
              width: 130,
              render: (_, account) => {
                const b = budgets.get(account.id);
                return (
                  <span className="muted">{b ? recoveryText(b.recovery_with_debt) : "—"}</span>
                );
              },
            },
            {
              title: "",
              align: "right",
              width: 220,
              render: (_, account) => {
                const b = budgets.get(account.id);
                return (
                  <Space size={0}>
                    {b && Number(b.balance) < 0 && (
                      <Button
                        type="link"
                        size="small"
                        onClick={() =>
                          setCover({ to_account_id: account.id, amount: -Number(b.balance) })
                        }
                      >
                        Cobrir
                      </Button>
                    )}
                    <Button type="link" size="small" onClick={() => open(account)}>
                      Editar
                    </Button>
                    <Popconfirm
                      title="Excluir verba?"
                      description="Todas as transações e parcelas dela serão excluídas junto."
                      onConfirm={() => removeMutation.mutate(account.id)}
                    >
                      <Button type="link" size="small" danger>
                        Excluir
                      </Button>
                    </Popconfirm>
                  </Space>
                );
              },
            },
          ]}
        />
      </Card>

      <div className="accounts-grid">
        <LimitsCard />
        <WalletsCard />
      </div>

      <TransferModal
        open={cover !== null}
        defaults={cover ?? undefined}
        onClose={() => setCover(null)}
      />

      <Modal
        title={editing === "new" ? "Nova verba" : "Editar verba"}
        open={editing !== null}
        onCancel={() => setEditing(null)}
        onOk={() => form.submit()}
        confirmLoading={saveMutation.isPending}
      >
        <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate(values)}>
          <Form.Item
            name="name"
            label="Nome"
            rules={[
              { required: true, whitespace: true },
              {
                validator: (_, value: string | undefined) =>
                  accounts.some(
                    (a) =>
                      a.name.toLowerCase() === value?.trim().toLowerCase() &&
                      (editing === "new" || a.id !== editing?.id),
                  )
                    ? Promise.reject(new Error("Já existe uma verba ou carteira com esse nome"))
                    : Promise.resolve(),
              },
            ]}
          >
            <Input placeholder="Ex: Pessoal" />
          </Form.Item>
          <Form.Item
            name="color"
            label="Cor"
            rules={[{ required: true }]}
            getValueFromEvent={(color) => (typeof color === "string" ? color : color.toHexString())}
          >
            <ColorPicker format="hex" />
          </Form.Item>
          <Space size={12} align="start">
            <Form.Item
              name="receives_remainder"
              label="Recebe o restante do salário"
              valuePropName="checked"
              tooltip="Todo mês recebe o salário menos o valor mensal das outras verbas — quando o salário muda, ela se ajusta sozinha. Só uma verba pode ter isso."
            >
              <Switch />
            </Form.Item>
            <Form.Item
              name="monthly_yield"
              label="Rendimento estimado"
              tooltip="Só para a projeção: rende sobre o saldo positivo no começo de cada mês. Ex.: caixinha a ~100% do CDI ≈ 0,8% ao mês líquido."
            >
              <InputNumber<number>
                min={0}
                max={10}
                step={0.1}
                precision={2}
                suffix="% a.m."
                decimalSeparator=","
                placeholder="Nenhum"
                style={{ width: 150 }}
              />
            </Form.Item>
          </Space>
          <Space size={12} align="start" style={{ display: remainderOn ? "none" : undefined }}>
            <Form.Item
              name="monthly_amount"
              label="Valor mensal"
              tooltip="Entra no dia 1 de cada mês. Se você gastar mais que o saldo, ele fica negativo e os próximos meses vão abatendo."
            >
              <InputNumber<number>
                min={0}
                step={100}
                precision={2}
                prefix="R$"
                decimalSeparator=","
                placeholder="Nenhum"
                style={{ width: 180 }}
              />
            </Form.Item>
            <Form.Item
              name="start_month"
              label="A partir de"
              tooltip="Os meses anteriores mantêm o valor que tinham."
              rules={[{ required: true }]}
            >
              <DatePicker picker="month" format="MMM/YYYY" allowClear={false} />
            </Form.Item>
          </Space>
          {history.length > 0 && (
            <>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Histórico do valor mensal
              </Typography.Text>
              {history.map((a) => (
                <Row key={a.id} justify="space-between" align="middle" style={{ padding: "2px 0" }}>
                  <span>
                    desde {formatMonth(a.start_month)}:{" "}
                    {Number(a.amount) > 0 ? formatMoney(a.amount) : "pausada"}
                  </span>
                  <Popconfirm
                    title="Remover essa mudança de valor?"
                    onConfirm={() => removeAllocationMutation.mutate(a.id)}
                  >
                    <Button
                      size="small"
                      type="text"
                      danger
                      icon={<DeleteOutlined />}
                      aria-label="Remover mudança de valor"
                    />
                  </Popconfirm>
                </Row>
              ))}
            </>
          )}
        </Form>
      </Modal>
    </div>
  );
}

/** The monthly salary the budgets come out of, and how much of it no budget takes. */
function SalaryCard() {
  const overview = useQuery({
    queryKey: ["dashboard", "budgets"],
    queryFn: budgetsApi.overview,
  }).data;
  const salaries = useQuery({ queryKey: ["salaries"], queryFn: planningApi.salaries }).data ?? [];
  const [amount, setAmount] = useState<number | null>(null);
  const [month, setMonth] = useState<Dayjs>(dayjs().add(1, "month").startOf("month"));
  const saveMutation = useMutation({
    mutationFn: () => planningApi.setSalary(month.format("YYYY-MM-01"), amount!.toFixed(2)),
    onSuccess: () => {
      setAmount(null);
    },
  });
  const removeMutation = useMutation({ mutationFn: planningApi.removeSalary });
  if (!overview) return null;
  const unallocated = overview.unallocated == null ? null : Number(overview.unallocated);

  const history = [...salaries].sort((x, y) => x.start_month.localeCompare(y.start_month));
  const rows = history.map((sal, i) => ({
    ...sal,
    change: i > 0 ? Number(sal.amount) / Number(history[i - 1].amount) - 1 : null,
  }));

  return (
    <Card
      size="small"
      className="accounts-card"
      title="Salário líquido"
      extra={
        <span className="muted" style={{ fontSize: 12 }}>
          o salário de um mês é distribuído nas verbas do mês seguinte
        </span>
      }
    >
      <div className="salary">
        <div className="salary__main">
          <div className="salary__stats">
            <div>
              <div className="stat-label">Salário deste mês</div>
              <div className="stat-value num">
                {overview.monthly_salary == null ? (
                  <span className="muted">—</span>
                ) : (
                  formatMoney(overview.monthly_salary)
                )}
              </div>
              {overview.monthly_salary == null && history.length > 0 && (
                <div className="cell-hint">
                  começa em {formatMonth(history[0].start_month)} ({formatMoney(history[0].amount)})
                </div>
              )}
            </div>
            <div>
              <div className="stat-label">Distribuído nas verbas</div>
              <div className="stat-value num">{formatMoney(overview.allocated)}</div>
            </div>
            <div>
              <div className="stat-label">
                {unallocated == null || unallocated >= 0
                  ? "Sem destino"
                  : "Verbas passam do salário em"}
              </div>
              <div
                className="stat-value num"
                style={unallocated != null && unallocated < 0 ? { color: "#dc2626" } : undefined}
              >
                {unallocated == null ? "—" : formatMoney(Math.abs(unallocated))}
              </div>
            </div>
          </div>
          <div className="salary__form">
            <div>
              <div className="stat-label">Novo salário</div>
              <InputNumber<number>
                min={0}
                step={100}
                precision={2}
                prefix="R$"
                decimalSeparator=","
                placeholder="0,00"
                value={amount}
                onChange={setAmount}
                style={{ width: 170 }}
              />
            </div>
            <div>
              <div className="stat-label">A partir de</div>
              <DatePicker
                picker="month"
                format="MMM/YYYY"
                allowClear={false}
                value={month}
                onChange={(v) => v && setMonth(v)}
                style={{ width: 140 }}
              />
            </div>
            <Button
              type="primary"
              disabled={amount == null}
              loading={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              Salvar
            </Button>
          </div>
        </div>
        <div className="salary__history">
          <div className="stat-label" style={{ marginBottom: 4 }}>
            Histórico
          </div>
          {rows.length === 0 ? (
            <span className="muted">Nenhum salário informado.</span>
          ) : (
            <Table
              scroll={{ x: "max-content" }}
              size="small"
              rowKey="id"
              pagination={false}
              dataSource={rows}
              columns={[
                { title: "Desde", render: (_, r) => formatMonth(r.start_month) },
                {
                  title: "Salário",
                  align: "right",
                  render: (_, r) => <span className="num">{formatMoney(r.amount)}</span>,
                },
                {
                  title: "Variação",
                  align: "right",
                  render: (_, r) =>
                    r.change == null ? (
                      <span className="muted">—</span>
                    ) : (
                      <span
                        className="num"
                        style={{ color: r.change >= 0 ? "#16a34a" : "#dc2626" }}
                      >
                        {r.change >= 0 ? "+" : ""}
                        {(r.change * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%
                      </span>
                    ),
                },
                {
                  title: "",
                  width: 40,
                  render: (_, r) => (
                    <Popconfirm
                      title="Remover esse salário?"
                      onConfirm={() => removeMutation.mutate(r.id)}
                    >
                      <Button
                        size="small"
                        type="text"
                        danger
                        icon={<DeleteOutlined />}
                        aria-label="Remover salário"
                      />
                    </Popconfirm>
                  ),
                },
              ]}
            />
          )}
        </div>
      </div>
    </Card>
  );
}
