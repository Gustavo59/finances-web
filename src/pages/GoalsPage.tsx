import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Button,
  Card,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Progress,
  Row,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { goalsApi } from "../api/goals";
import type { Goal, GoalProgress } from "../api/types";
import { useAccounts } from "../context/AccountContext";
import { ColorDot } from "../components/ColorDot";
import { IconPicker } from "../components/IconPicker";
import { formatMoney } from "../components/Money";
import { formatMonth } from "../utils/budgets";

interface GoalFormValues {
  account_id: string;
  name: string;
  icon?: string | null;
  target_amount: number;
  target_date?: Dayjs | null;
  share_percent: number;
}

function forecastText(p: GoalProgress): string {
  if (p.forecast === "reached") return "Alvo atingido";
  if (p.forecast === "never") return "Sem previsão: a meta não está recebendo nada por mês";
  return `No ritmo atual, chega em ${formatMonth(p.forecast_month!)}`;
}

/** Goals inside accounts: each owns a share of its account plus what is
 * tagged with it (rules in finances-api's app/services/goals.py). */
export function GoalsPage() {
  const { accounts } = useAccounts();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Goal | "new" | null>(null);
  const [form] = Form.useForm<GoalFormValues>();

  const { data: goals = [], isLoading } = useQuery({ queryKey: ["goals"], queryFn: goalsApi.list });
  const { data: progress = [] } = useQuery({
    queryKey: ["dashboard", "goals"],
    queryFn: goalsApi.progress,
  });
  const progressById = useMemo(
    () => new Map(progress.flatMap((a) => a.goals).map((g) => [g.goal_id, g])),
    [progress],
  );

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["goals"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["transactions"] });
  };

  const formAccount = Form.useWatch("account_id", form);
  const shareTaken = (accountId?: string) =>
    goals
      .filter((g) => g.account_id === accountId && (editing === "new" || g.id !== editing?.id))
      .reduce((sum, g) => sum + Number(g.share_percent), 0);

  const open = (goal: Goal | "new", accountId?: string) => {
    form.resetFields();
    if (goal === "new") {
      const account =
        accountId ?? accounts.find((a) => a.name.toLowerCase() === "metas")?.id ?? accounts[0]?.id;
      const taken = goals
        .filter((g) => g.account_id === account)
        .reduce((s, g) => s + Number(g.share_percent), 0);
      form.setFieldsValue({ account_id: account, share_percent: Math.max(0, 100 - taken) });
    } else {
      form.setFieldsValue({
        account_id: goal.account_id,
        name: goal.name,
        icon: goal.icon,
        target_amount: Number(goal.target_amount),
        target_date: goal.target_date ? dayjs(goal.target_date) : null,
        share_percent: Number(goal.share_percent),
      });
    }
    setEditing(goal);
  };

  const saveMutation = useMutation({
    mutationFn: (values: GoalFormValues) => {
      const body = {
        name: values.name.trim(),
        icon: values.icon ?? null,
        target_amount: values.target_amount.toFixed(2),
        target_date: values.target_date ? values.target_date.format("YYYY-MM-DD") : null,
        share_percent: values.share_percent.toFixed(2),
      };
      return editing === "new"
        ? goalsApi.create({ ...body, account_id: values.account_id })
        : goalsApi.update(editing!.id, body);
    },
    onSuccess: () => {
      refresh();
      setEditing(null);
    },
  });
  const removeMutation = useMutation({ mutationFn: goalsApi.remove, onSuccess: refresh });

  const byAccount = accounts
    .map((account) => ({
      account,
      goals: goals.filter((g) => g.account_id === account.id),
      summary: progress.find((p) => p.account_id === account.id),
    }))
    .filter((x) => x.goals.length > 0);

  return (
    <div>
      <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          Metas
        </Typography.Title>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => open("new")}
          disabled={accounts.length === 0}
        >
          Nova meta
        </Button>
      </Row>
      <Typography.Paragraph type="secondary">
        Cada meta fica com uma porcentagem da conta. O que você lançar com a meta (por exemplo, a
        passagem da viagem) entra ou sai só dela; o resto é dividido pelas porcentagens.
      </Typography.Paragraph>

      {isLoading ? (
        <Spin />
      ) : byAccount.length === 0 ? (
        <Empty description="Nenhuma meta ainda" />
      ) : (
        <Space orientation="vertical" size={16} style={{ width: "100%" }}>
          {byAccount.map(({ account, goals: accountGoals, summary }) => (
            <Card
              key={account.id}
              size="small"
              title={
                <Space>
                  <ColorDot color={account.color} size={14} />
                  {account.name}
                  {summary && (
                    <Typography.Text type="secondary">
                      saldo {formatMoney(summary.balance)}
                    </Typography.Text>
                  )}
                </Space>
              }
              extra={
                <Button size="small" type="link" onClick={() => open("new", account.id)}>
                  Nova meta nesta conta
                </Button>
              }
            >
              <Space orientation="vertical" size={12} style={{ width: "100%" }}>
                {accountGoals.map((goal) => {
                  const p = progressById.get(goal.id);
                  return (
                    <div
                      key={goal.id}
                      className="list-row"
                      style={{ cursor: "pointer", alignItems: "flex-start" }}
                      onClick={() => open(goal)}
                    >
                      <div style={{ fontSize: 24, width: 32, textAlign: "center" }}>
                        {goal.icon ?? "🎯"}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <Row justify="space-between">
                          <span style={{ fontWeight: 600 }}>
                            {goal.name} <Tag>{Number(goal.share_percent)}%</Tag>
                          </span>
                          {p && (
                            <span>
                              <b>{formatMoney(p.saved)}</b> de {formatMoney(goal.target_amount)}
                            </span>
                          )}
                        </Row>
                        {p && (
                          <>
                            <Progress
                              percent={Math.min(100, Math.round(Number(p.progress) * 1000) / 10)}
                              status={p.forecast === "reached" ? "success" : "active"}
                              size="small"
                            />
                            <div style={{ fontSize: 12, color: "rgba(0,0,0,0.55)" }}>
                              {forecastText(p)} · ritmo {formatMoney(p.monthly_pace)}/mês
                            </div>
                            {goal.target_date && p.forecast !== "reached" && (
                              <div style={{ fontSize: 12 }}>
                                Até {dayjs(goal.target_date).format("MMM/YYYY")}: precisa de{" "}
                                <b>{formatMoney(p.required_monthly ?? 0)}/mês</b>{" "}
                                {p.on_track ? (
                                  <Tag color="green">no prazo</Tag>
                                ) : (
                                  <Tag color="orange">atrasada</Tag>
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                      <Popconfirm
                        title="Excluir meta?"
                        description="As transações etiquetadas continuam, sem meta (voltam a ser divididas)."
                        onConfirm={(e) => {
                          e?.stopPropagation();
                          removeMutation.mutate(goal.id);
                        }}
                        onCancel={(e) => e?.stopPropagation()}
                      >
                        <Button
                          danger
                          type="text"
                          size="small"
                          onClick={(e) => e.stopPropagation()}
                        >
                          Excluir
                        </Button>
                      </Popconfirm>
                    </div>
                  );
                })}
                {summary && Number(summary.free_share) > 0 && (
                  <Typography.Text type="secondary">
                    Livre ({Number(summary.free_share)}% da conta):{" "}
                    {formatMoney(summary.free_amount)}
                  </Typography.Text>
                )}
              </Space>
            </Card>
          ))}
        </Space>
      )}

      <Modal
        title={editing === "new" ? "Nova meta" : "Editar meta"}
        open={editing !== null}
        onCancel={() => setEditing(null)}
        onOk={() => form.submit()}
        confirmLoading={saveMutation.isPending}
      >
        <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate(values)}>
          <Form.Item name="account_id" label="Conta" rules={[{ required: true }]}>
            <Select
              disabled={editing !== "new"}
              options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            />
          </Form.Item>
          <Space size={12} align="start">
            <Form.Item name="icon" label="Ícone">
              <IconPicker />
            </Form.Item>
            <Form.Item
              name="name"
              label="Nome"
              rules={[
                { required: true, whitespace: true },
                {
                  validator: (_, value: string | undefined) =>
                    goals.some(
                      (g) =>
                        g.account_id === formAccount &&
                        g.name.toLowerCase() === value?.trim().toLowerCase() &&
                        (editing === "new" || g.id !== editing?.id),
                    )
                      ? Promise.reject(new Error("Essa conta já tem uma meta com esse nome"))
                      : Promise.resolve(),
                },
              ]}
            >
              <Input placeholder="Ex: Casa, Viagem" style={{ width: 280 }} />
            </Form.Item>
          </Space>
          <Space size={12} align="start">
            <Form.Item name="target_amount" label="Valor-alvo" rules={[{ required: true }]}>
              <InputNumber<number>
                min={0.01}
                step={1000}
                precision={2}
                prefix="R$"
                decimalSeparator=","
                style={{ width: 180 }}
              />
            </Form.Item>
            <Form.Item name="target_date" label="Data-alvo (opcional)">
              <DatePicker format="DD/MM/YYYY" placeholder="Sem prazo" />
            </Form.Item>
          </Space>
          <Form.Item
            name="share_percent"
            label="Porcentagem da conta"
            dependencies={["account_id"]}
            extra={`Outras metas desta conta já usam ${shareTaken(formAccount)}%.`}
            rules={[
              { required: true },
              {
                validator: (_, value: number | undefined) =>
                  value != null && value + shareTaken(formAccount) > 100
                    ? Promise.reject(
                        new Error(`Passa de 100% (sobram ${100 - shareTaken(formAccount)}%)`),
                      )
                    : Promise.resolve(),
              },
            ]}
          >
            <InputNumber<number>
              min={0}
              max={100}
              precision={2}
              suffix="%"
              style={{ width: 140 }}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
