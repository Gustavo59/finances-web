import { useMemo, useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
  Spin,
  Typography,
} from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { accountsApi } from "../api/accounts";
import { budgetsApi } from "../api/budgets";
import { useAccounts } from "../context/AccountContext";
import { Money, formatMoney } from "../components/Money";
import { RecoveryTag } from "../components/BudgetBits";
import { TransferModal, type TransferDefaults } from "../components/TransferModal";
import { allocationFor, formatMonth } from "../utils/budgets";
import { pickRandomAccountColor } from "../utils/colors";
import type { Account } from "../api/types";

interface AccountFormValues {
  name: string;
  color: string;
  monthly_amount: number | null;
  start_month: Dayjs;
}

/** Accounts are the user's budgets ("verbas"): each one can get a monthly
 * amount, changed from a given month on (the months before keep theirs). */
export function AccountsPage() {
  const { accounts, isLoading } = useAccounts();
  const queryClient = useQueryClient();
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

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["accounts"] });
    queryClient.invalidateQueries({ queryKey: ["allocations"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const open = (account: Account | "new") => {
    const month = dayjs().startOf("month");
    form.resetFields();
    if (account === "new") {
      form.setFieldsValue({
        color: pickRandomAccountColor(accounts.map((a) => a.color)),
        monthly_amount: null,
        start_month: month,
      });
    } else {
      form.setFieldsValue({
        name: account.name,
        color: account.color,
        monthly_amount: allocationFor(allocations, account.id, month.format("YYYY-MM-DD")) || null,
        start_month: month,
      });
    }
    setEditing(account);
  };

  const saveMutation = useMutation({
    mutationFn: async (values: AccountFormValues) => {
      const body = { name: values.name.trim(), color: values.color };
      const account =
        editing === "new"
          ? await accountsApi.create({ ...body, icon: null })
          : await accountsApi.update(editing!.id, body);
      const startMonth = values.start_month.startOf("month").format("YYYY-MM-DD");
      const amount = values.monthly_amount ?? 0;
      const hasBudget = allocations.some((a) => a.account_id === account.id);
      // Only a real change from that month on becomes an allocation row.
      if (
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
      refresh();
      setEditing(null);
    },
  });

  const removeMutation = useMutation({ mutationFn: accountsApi.remove, onSuccess: refresh });
  const removeAllocationMutation = useMutation({
    mutationFn: budgetsApi.removeAllocation,
    onSuccess: refresh,
  });

  const history =
    editing && editing !== "new" ? allocations.filter((a) => a.account_id === editing.id) : [];

  return (
    <div>
      <PageHeader
        title="Contas e verbas"
        subtitle="Cada conta é uma verba: defina quanto entra por mês e acompanhe saldo, dívidas e quando volta ao positivo."
        actions={
          <>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => open("new")}>
              Nova conta
            </Button>
          </>
        }
      />

      <SalaryCard />

      {isLoading ? (
        <Spin />
      ) : accounts.length === 0 ? (
        <Empty description="Nenhuma conta ainda" />
      ) : (
        <Space orientation="vertical" size={8} style={{ width: "100%" }}>
          {accounts.map((account) => {
            const budget = budgets.get(account.id);
            return (
              <div key={account.id} className="list-row" style={{ alignItems: "flex-start" }}>
                <div
                  className="icon-bubble"
                  style={{ width: 40, height: 40, fontSize: 17, position: "relative" }}
                >
                  {account.icon ?? account.name.slice(0, 1).toUpperCase()}
                  <span
                    className="dot"
                    style={{
                      background: account.color,
                      position: "absolute",
                      right: 0,
                      bottom: 1,
                      width: 11,
                      height: 11,
                      border: "2px solid #fff",
                    }}
                  />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500 }}>{account.name}</div>
                  <div style={{ color: "rgba(0,0,0,0.45)", fontSize: 12 }}>
                    {budget && Number(budget.monthly_amount) > 0
                      ? `Verba de ${formatMoney(budget.monthly_amount)}/mês`
                      : "Sem verba mensal"}
                    {budget &&
                      Number(budget.recurring_monthly) < 0 &&
                      ` · contas fixas ${formatMoney(-Number(budget.recurring_monthly))}/mês`}
                  </div>
                  {budget && (
                    <Space size={4} wrap style={{ marginTop: 4 }}>
                      <RecoveryTag recovery={budget.recovery} label="Saldo positivo em" />
                      <RecoveryTag recovery={budget.recovery_with_debt} label="Sem dívidas em" />
                    </Space>
                  )}
                </div>
                {budget && (
                  <div style={{ textAlign: "right", minWidth: 150 }}>
                    <div style={{ fontSize: 12, color: "rgba(0,0,0,0.45)" }}>Saldo</div>
                    <div style={{ fontWeight: 600 }}>
                      <Money value={budget.balance} colorize />
                    </div>
                  </div>
                )}
                {budget && (
                  <div style={{ textAlign: "right", minWidth: 150 }}>
                    <div style={{ fontSize: 12, color: "rgba(0,0,0,0.45)" }}>Com devedor</div>
                    <div style={{ fontWeight: 600 }}>
                      <Money value={budget.balance_with_debt} colorize />
                    </div>
                  </div>
                )}
                {budget && Number(budget.balance) < 0 && (
                  <Button
                    type="text"
                    onClick={() =>
                      setCover({ to_account_id: account.id, amount: -Number(budget.balance) })
                    }
                  >
                    Cobrir
                  </Button>
                )}
                <Button type="text" onClick={() => open(account)}>
                  Editar
                </Button>
                <Popconfirm
                  title="Excluir conta?"
                  description="Todas as transações, parcelas e verbas dessa conta serão excluídas junto."
                  onConfirm={() => removeMutation.mutate(account.id)}
                >
                  <Button danger type="text">
                    Excluir
                  </Button>
                </Popconfirm>
              </div>
            );
          })}
        </Space>
      )}

      <TransferModal
        open={cover !== null}
        defaults={cover ?? undefined}
        onClose={() => setCover(null)}
      />

      <Modal
        title={editing === "new" ? "Nova conta" : "Editar conta"}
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
                    ? Promise.reject(new Error("Já existe uma conta com esse nome"))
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
              name="monthly_amount"
              label="Verba mensal"
              tooltip="Entra no dia 1 de cada mês. Se você gastar mais que o saldo, ele fica negativo e os próximos meses vão abatendo."
            >
              <InputNumber<number>
                min={0}
                step={100}
                precision={2}
                prefix="R$"
                decimalSeparator=","
                placeholder="Sem verba"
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
                Histórico da verba
              </Typography.Text>
              {history.map((a) => (
                <Row key={a.id} justify="space-between" align="middle" style={{ padding: "2px 0" }}>
                  <span>
                    desde {formatMonth(a.start_month)}:{" "}
                    {Number(a.amount) > 0 ? formatMoney(a.amount) : "pausada"}
                  </span>
                  <Popconfirm
                    title="Remover essa mudança de verba?"
                    onConfirm={() => removeAllocationMutation.mutate(a.id)}
                  >
                    <Button size="small" type="text" danger icon={<DeleteOutlined />} />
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
  const queryClient = useQueryClient();
  const overview = useQuery({
    queryKey: ["dashboard", "budgets"],
    queryFn: budgetsApi.overview,
  }).data;
  const [draft, setDraft] = useState<number | null | undefined>(undefined);
  const saveMutation = useMutation({
    mutationFn: (salary: number | null) =>
      budgetsApi.updateSettings({ monthly_salary: salary == null ? null : salary.toFixed(2) }),
    onSuccess: () => {
      setDraft(undefined);
      queryClient.invalidateQueries({ queryKey: ["dashboard", "budgets"] });
    },
  });
  if (!overview) return null;
  const saved = overview.monthly_salary == null ? null : Number(overview.monthly_salary);
  const value = draft === undefined ? saved : draft;
  const unallocated = overview.unallocated == null ? null : Number(overview.unallocated);

  return (
    <Card size="small" style={{ marginBottom: 12 }}>
      <Space size={16} wrap align="center">
        <span>Salário mensal</span>
        <InputNumber<number>
          min={0}
          step={100}
          precision={2}
          prefix="R$"
          decimalSeparator=","
          placeholder="Não informado"
          value={value}
          onChange={(v) => setDraft(v)}
          style={{ width: 180 }}
        />
        {draft !== undefined && draft !== saved && (
          <Button
            type="primary"
            size="small"
            loading={saveMutation.isPending}
            onClick={() => saveMutation.mutate(draft)}
          >
            Salvar
          </Button>
        )}
        <span>
          Distribuído em verbas: <b>{formatMoney(overview.allocated)}</b>
        </span>
        {unallocated != null && (
          <span>
            {unallocated >= 0 ? "Sem verba: " : "Verbas passam do salário em "}
            <b style={{ color: unallocated >= 0 ? undefined : "#cf1322" }}>
              {formatMoney(Math.abs(unallocated))}
            </b>
          </span>
        )}
      </Space>
    </Card>
  );
}
