import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Form, Input, Modal, Popconfirm, Tooltip } from "antd";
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
      style={{ marginTop: 12 }}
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
        wallets.map((wallet) => {
          const b = balances.find((x) => x.account_id === wallet.id);
          return (
            <div key={wallet.id} className="list-row" style={{ alignItems: "flex-start" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 500 }}>{wallet.name}</div>
                {(b?.currencies ?? []).length === 0 ? (
                  <span className="muted" style={{ fontSize: 12 }}>
                    Vazia
                  </span>
                ) : (
                  b!.currencies.map((c) => {
                    const rate =
                      Number(c.bought_units) > 0
                        ? Number(c.bought_cost) / Number(c.bought_units)
                        : null;
                    return (
                      <div
                        key={c.currency}
                        style={{ fontSize: 13, display: "flex", gap: 12, flexWrap: "wrap" }}
                      >
                        <b className="num">{formatCurrency(c.balance, c.currency)}</b>
                        {c.currency !== "BRL" && (
                          <span className="muted">
                            custou {formatMoney(c.cost)}
                            {rate !== null && (
                              <Tooltip
                                title={`${formatMoney(c.bought_cost)} viraram ${formatCurrency(c.bought_units, c.currency)}; taxas mostradas: ${formatMoney(c.fees)}`}
                              >
                                {" "}
                                · comprado a {formatMoney(rate < 0.1 ? rate * 1000 : rate)}
                                {rate < 0.1 ? ` por mil ${c.currency}` : ` por ${c.currency}`}
                              </Tooltip>
                            )}
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
              <Popconfirm
                title="Excluir carteira?"
                description="Os lançamentos e conversões dela serão excluídos junto."
                onConfirm={() => remove.mutate(wallet.id)}
              >
                <Button danger type="text">
                  Excluir
                </Button>
              </Popconfirm>
            </div>
          );
        })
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
