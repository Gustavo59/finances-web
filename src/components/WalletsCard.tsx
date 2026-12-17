import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Form, Input, Modal, Popconfirm, Table, Tooltip } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { accountsApi } from "../api/accounts";
import { walletsApi } from "../api/trips";
import { useAccounts } from "../context/AccountContext";
import { formatCurrency } from "../utils/currency";
import { formatMoney } from "./Money";

/** Wallets: money kept apart from the verbas (Revolut, Nomad), in any
 * currency. Each currency shows its balance and what it cost in reais; the
 * exchanges into it show the effective rate and the fees. */
export function WalletsCard() {
  const { wallets, allAccounts } = useAccounts();
  const queryClient = useQueryClient();
  const balances =
    useQuery({ queryKey: ["dashboard", "wallets"], queryFn: walletsApi.balances }).data ?? [];
  const [creating, setCreating] = useState(false);
  const [form] = Form.useForm<{ name: string }>();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["accounts"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };
  const create = useMutation({
    mutationFn: (name: string) =>
      accountsApi.create({
        name: name.trim(),
        color: "#64748b",
        icon: null,
        receives_remainder: false,
        monthly_yield: null,
        kind: "wallet",
      }),
    onSuccess: () => {
      refresh();
      setCreating(false);
    },
  });
  const remove = useMutation({ mutationFn: accountsApi.remove, onSuccess: refresh });

  return (
    <Card
      size="small"
      title="Carteiras"
      extra={
        <Button
          size="small"
          icon={<PlusOutlined />}
          onClick={() => (form.resetFields(), setCreating(true))}
        >
          Nova carteira
        </Button>
      }
    >
      {wallets.length === 0 ? (
        <span className="muted">
          Dinheiro guardado fora das verbas, em qualquer moeda (Revolut, Nomad). Mandar dinheiro
          para cá é uma transferência; converter é uma transferência entre moedas.
        </span>
      ) : (
        <Table
          size="small"
          pagination={false}
          rowKey="key"
          dataSource={wallets.flatMap((wallet) => {
            const list = (
              balances.find((x) => x.account_id === wallet.id)?.currencies ?? []
            ).filter((c) => c.currency !== "BRL" || Number(c.balance) !== 0);
            const rows = list.length > 0 ? list : [null];
            return rows.map((c, i) => ({
              key: `${wallet.id}-${c?.currency ?? "none"}`,
              wallet,
              c,
              first: i === 0,
              span: rows.length,
            }));
          })}
          columns={[
            {
              title: "Carteira",
              onCell: (r) => ({ rowSpan: r.first ? r.span : 0 }),
              render: (_, r) => <span style={{ fontWeight: 500 }}>{r.wallet.name}</span>,
            },
            {
              title: "Saldo",
              align: "right",
              render: (_, r) =>
                r.c ? (
                  <b className="num">{formatCurrency(r.c.balance, r.c.currency)}</b>
                ) : (
                  <span className="muted">vazia</span>
                ),
            },
            {
              title: "Custou",
              align: "right",
              render: (_, r) =>
                r.c && r.c.currency !== "BRL" ? (
                  <span className="num">{formatMoney(r.c.cost)}</span>
                ) : (
                  <span className="muted">—</span>
                ),
            },
            {
              title: (
                <Tooltip title="Reais que saíram ÷ moeda que chegou, nas conversões para esta carteira (taxas incluídas)">
                  Câmbio médio
                </Tooltip>
              ),
              align: "right",
              render: (_, r) => {
                if (!r.c || Number(r.c.bought_units) === 0) return <span className="muted">—</span>;
                const rate = Number(r.c.bought_cost) / Number(r.c.bought_units);
                return (
                  <Tooltip
                    title={`${formatMoney(r.c.bought_cost)} viraram ${formatCurrency(r.c.bought_units, r.c.currency)}; taxas mostradas: ${formatMoney(r.c.fees)}`}
                  >
                    <span className="num">
                      {rate < 0.1 ? `${formatMoney(rate * 1000)} / mil` : formatMoney(rate)}
                    </span>
                  </Tooltip>
                );
              },
            },
            {
              title: "",
              align: "right",
              width: 80,
              onCell: (r) => ({ rowSpan: r.first ? r.span : 0 }),
              render: (_, r) => (
                <Popconfirm
                  title="Excluir carteira?"
                  description="Os lançamentos e conversões dela serão excluídos junto."
                  onConfirm={() => remove.mutate(r.wallet.id)}
                >
                  <Button type="link" size="small" danger>
                    Excluir
                  </Button>
                </Popconfirm>
              ),
            },
          ]}
        />
      )}
      <Modal
        title="Nova carteira"
        open={creating}
        onCancel={() => setCreating(false)}
        onOk={() => form.submit()}
        confirmLoading={create.isPending}
      >
        <Form form={form} layout="vertical" onFinish={(v) => create.mutate(v.name)}>
          <Form.Item
            name="name"
            label="Nome"
            rules={[
              { required: true, whitespace: true },
              {
                validator: (_, value: string | undefined) =>
                  allAccounts.some((a) => a.name.toLowerCase() === value?.trim().toLowerCase())
                    ? Promise.reject(new Error("Já existe uma conta com esse nome"))
                    : Promise.resolve(),
              },
            ]}
          >
            <Input placeholder="Ex: Revolut" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
