import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Progress,
  Select,
  Space,
  Table,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { limitsApi } from "../api/limits";
import type { SpendingLimit } from "../api/types";
import { useAccounts } from "../context/AccountContext";
import { formatMoney } from "./Money";

/** Spending limits: monthly ceilings for one kind of spending inside a verba
 * (e.g. Desejos), tagged on each transaction. The bar is this month's usage;
 * the projection expects each limit to be spent every month. */
export function LimitsCard() {
  const { accounts } = useAccounts();
  const queryClient = useQueryClient();
  const limits = useQuery({ queryKey: ["limits"], queryFn: limitsApi.list }).data ?? [];
  const usage =
    useQuery({ queryKey: ["dashboard", "limits"], queryFn: () => limitsApi.usage() }).data ?? [];
  const [editing, setEditing] = useState<SpendingLimit | "new" | null>(null);
  const [form] = Form.useForm();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["limits"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };
  const save = useMutation({
    mutationFn: (v: { name: string; account_id: string; monthly_amount: number }) =>
      editing === "new"
        ? limitsApi.create({
            ...v,
            name: v.name.trim(),
            monthly_amount: v.monthly_amount.toFixed(2),
          })
        : limitsApi.update(editing!.id, {
            name: v.name.trim(),
            monthly_amount: v.monthly_amount.toFixed(2),
          }),
    onSuccess: () => {
      refresh();
      setEditing(null);
    },
  });
  const remove = useMutation({ mutationFn: limitsApi.remove, onSuccess: refresh });
  const open = (limit: SpendingLimit | "new") => {
    form.resetFields();
    if (limit === "new")
      form.setFieldsValue({
        account_id: accounts.find((a) => a.receives_remainder)?.id ?? accounts[0]?.id,
      });
    else form.setFieldsValue({ ...limit, monthly_amount: Number(limit.monthly_amount) });
    setEditing(limit);
  };

  return (
    <Card
      size="small"
      title="Limites de gasto"
      extra={
        <Button size="small" icon={<PlusOutlined />} onClick={() => open("new")}>
          Novo limite
        </Button>
      }
    >
      {limits.length === 0 ? (
        <span className="muted">
          Nenhum limite. Ex.: Desejos com R$ 2.500 por mês no Pessoal — cada gasto escolhe se conta
          nele.
        </span>
      ) : (
        <Table<SpendingLimit>
          size="small"
          rowKey="id"
          pagination={false}
          dataSource={limits}
          columns={[
            {
              title: "Limite",
              render: (_, limit) => (
                <div>
                  <div style={{ fontWeight: 500 }}>{limit.name}</div>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {accounts.find((a) => a.id === limit.account_id)?.name}
                  </div>
                </div>
              ),
            },
            {
              title: "Este mês",
              render: (_, limit) => {
                const u = usage.find((x) => x.limit_id === limit.id);
                const percent = Number(u?.percent ?? 0);
                const color =
                  u?.status === "over" ? "#dc2626" : u?.status === "near" ? "#d97706" : "#64748b";
                return (
                  <div style={{ minWidth: 160 }}>
                    <div className="num" style={{ fontSize: 13 }}>
                      {formatMoney(u?.spent ?? 0)}{" "}
                      <span className="muted">de {formatMoney(limit.monthly_amount)}</span>
                    </div>
                    <Progress
                      percent={Math.min(percent, 100)}
                      showInfo={false}
                      size="small"
                      strokeColor={color}
                      style={{ margin: 0 }}
                    />
                  </div>
                );
              },
            },
            {
              title: "",
              align: "right",
              width: 140,
              render: (_, limit) => (
                <Space size={0}>
                  <Button type="link" size="small" onClick={() => open(limit)}>
                    Editar
                  </Button>
                  <Popconfirm
                    title="Excluir limite?"
                    description="Os gastos marcados nele continuam, só sem o limite."
                    onConfirm={() => remove.mutate(limit.id)}
                  >
                    <Button type="link" size="small" danger>
                      Excluir
                    </Button>
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      )}
      <Modal
        title={editing === "new" ? "Novo limite" : "Editar limite"}
        open={editing !== null}
        onCancel={() => setEditing(null)}
        onOk={() => form.submit()}
        confirmLoading={save.isPending}
      >
        <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)}>
          <Form.Item name="name" label="Nome" rules={[{ required: true, whitespace: true }]}>
            <Input placeholder="Ex: Desejos" />
          </Form.Item>
          <Form.Item name="account_id" label="Verba" rules={[{ required: true }]}>
            <Select
              disabled={editing !== "new"}
              options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            />
          </Form.Item>
          <Form.Item
            name="monthly_amount"
            label="Teto por mês"
            rules={[{ required: true }]}
            tooltip="Avisa em 80% e quando passa. No Futuro, a verba já conta com esse gasto todo mês."
          >
            <InputNumber<number>
              min={1}
              step={100}
              precision={2}
              prefix="R$"
              decimalSeparator=","
              style={{ width: 200 }}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
