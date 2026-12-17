import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
} from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { budgetsApi } from "../api/budgets";
import { transfersApi } from "../api/transfers";
import type { Transfer } from "../api/types";
import { useAccounts } from "../context/AccountContext";
import { CURRENCIES, formatCurrency } from "../utils/currency";
import { formatMoney } from "./Money";

interface TransferFormValues {
  from_account_id: string;
  to_account_id: string;
  from_currency: string;
  to_currency: string;
  amount: number;
  to_amount?: number | null;
  fee?: number | null;
  date: Dayjs;
  note?: string;
}

export interface TransferDefaults {
  from_account_id?: string;
  to_account_id?: string;
  amount?: number;
}

const wholeUnits = (currency: string) => ["JPY", "KRW", "CLP"].includes(currency);

/** New transfer between accounts, or edit one (`transfer`): only amounts,
 * fee, date and note can change. Between verbas it moves reais; with a
 * wallet it can also change currency (an exchange: what leaves, what
 * arrives and the fee shown) — even inside one wallet (reais to yen at
 * Revolut). Picking a destination verba that is negative offers to cover
 * exactly what it owes. */
export function TransferModal({
  open,
  transfer,
  defaults,
  onClose,
}: {
  open: boolean;
  transfer?: Transfer | null;
  defaults?: TransferDefaults;
  onClose: () => void;
}) {
  const { accounts, wallets, allAccounts } = useAccounts();
  const queryClient = useQueryClient();
  const [form] = Form.useForm<TransferFormValues>();
  const budgets = useQuery({
    queryKey: ["dashboard", "budgets"],
    queryFn: budgetsApi.overview,
    enabled: open,
  }).data;
  const balanceOf = (id?: string) =>
    Number(budgets?.budgets.find((b) => b.account_id === id)?.balance ?? 0);
  const isWallet = (id?: string) => allAccounts.find((a) => a.id === id)?.kind === "wallet";

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue(
      transfer
        ? {
            from_account_id: transfer.from_account_id,
            to_account_id: transfer.to_account_id,
            from_currency: transfer.from_currency,
            to_currency: transfer.to_currency,
            amount: Number(transfer.amount),
            to_amount: Number(transfer.to_amount),
            fee: transfer.fee == null ? null : Number(transfer.fee),
            date: dayjs(transfer.date),
            note: transfer.note ?? undefined,
          }
        : { from_currency: "BRL", to_currency: "BRL", ...defaults, date: dayjs() },
    );
  }, [open, transfer, defaults, form]);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["transfers"] });
    queryClient.invalidateQueries({ queryKey: ["transactions"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    onClose();
  };

  const toId = Form.useWatch("to_account_id", form);
  const fromId = Form.useWatch("from_account_id", form);
  const fromCurrency = Form.useWatch("from_currency", form) ?? "BRL";
  const toCurrency = Form.useWatch("to_currency", form) ?? "BRL";
  const amount = Form.useWatch("amount", form);
  const toAmount = Form.useWatch("to_amount", form);
  const exchange = fromCurrency !== toCurrency;

  const saveMutation = useMutation({
    mutationFn: (values: TransferFormValues) => {
      const body = {
        amount: values.amount.toFixed(2),
        to_amount: exchange && values.to_amount ? values.to_amount.toFixed(2) : null,
        fee: exchange && values.fee ? values.fee.toFixed(2) : null,
        date: values.date.format("YYYY-MM-DD"),
        note: values.note?.trim() || null,
      };
      return transfer
        ? transfersApi.update(transfer.id, {
            ...body,
            to_amount: body.to_amount ?? undefined,
          })
        : transfersApi.create({
            ...body,
            from_account_id: values.from_account_id,
            to_account_id: values.to_account_id,
            from_currency: values.from_currency,
            to_currency: values.to_currency,
          });
    },
    onSuccess: refresh,
  });
  const removeMutation = useMutation({ mutationFn: transfersApi.remove, onSuccess: refresh });

  const owed = isWallet(toId) ? 0 : -balanceOf(toId);
  const groups = [
    {
      label: "Verbas",
      options: accounts.map((a) => ({
        value: a.id,
        label: `${a.name} (${formatMoney(balanceOf(a.id))})`,
      })),
    },
    ...(wallets.length > 0
      ? [{ label: "Carteiras", options: wallets.map((a) => ({ value: a.id, label: a.name })) }]
      : []),
  ];
  const currencyOptions = CURRENCIES.map((c) => ({ value: c, label: c }));
  const rate = exchange && amount && toAmount ? amount / toAmount : null;

  return (
    <Modal
      title={transfer ? "Editar transferência" : "Transferir"}
      open={open}
      onCancel={onClose}
      footer={
        <Space>
          {transfer && (
            <Popconfirm
              title="Excluir transferência?"
              onConfirm={() => removeMutation.mutate(transfer.id)}
            >
              <Button danger loading={removeMutation.isPending}>
                Excluir
              </Button>
            </Popconfirm>
          )}
          <Button onClick={onClose}>Cancelar</Button>
          <Button type="primary" loading={saveMutation.isPending} onClick={() => form.submit()}>
            Salvar
          </Button>
        </Space>
      }
    >
      <Form
        form={form}
        layout="vertical"
        onValuesChange={(changed) => {
          // A verba is always in reais.
          if ("from_account_id" in changed && !isWallet(changed.from_account_id))
            form.setFieldValue("from_currency", "BRL");
          if ("to_account_id" in changed && !isWallet(changed.to_account_id))
            form.setFieldValue("to_currency", "BRL");
        }}
        onFinish={(values) => saveMutation.mutate(values)}
      >
        <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          <Form.Item
            name="from_account_id"
            label="De"
            rules={[{ required: true }]}
            style={{ flex: 1 }}
          >
            <Select options={groups} disabled={!!transfer} placeholder="De onde sai" />
          </Form.Item>
          {isWallet(fromId) && (
            <Form.Item name="from_currency" label="Moeda">
              <Select options={currencyOptions} disabled={!!transfer} style={{ width: 90 }} />
            </Form.Item>
          )}
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          <Form.Item
            name="to_account_id"
            label="Para"
            style={{ flex: 1 }}
            dependencies={["from_account_id", "from_currency", "to_currency"]}
            rules={[
              { required: true },
              {
                validator: (_, value) =>
                  value && value === fromId && !exchange
                    ? Promise.reject(new Error("Escolha outra conta ou outra moeda"))
                    : Promise.resolve(),
              },
            ]}
            extra={
              !transfer && owed > 0 ? (
                <Button
                  type="link"
                  size="small"
                  style={{ padding: 0 }}
                  onClick={() => form.setFieldValue("amount", owed)}
                >
                  Cobrir o negativo ({formatMoney(owed)})
                </Button>
              ) : undefined
            }
          >
            <Select options={groups} disabled={!!transfer} placeholder="Para onde vai" />
          </Form.Item>
          {isWallet(toId) && (
            <Form.Item name="to_currency" label="Moeda">
              <Select options={currencyOptions} disabled={!!transfer} style={{ width: 90 }} />
            </Form.Item>
          )}
        </div>
        <Space size={12} align="start" wrap>
          <Form.Item
            name="amount"
            label={exchange ? "Sai (com a taxa)" : "Valor"}
            rules={[{ required: true }]}
          >
            <InputNumber<number>
              min={0.01}
              step={100}
              precision={wholeUnits(fromCurrency) ? 0 : 2}
              prefix={fromCurrency}
              decimalSeparator=","
              style={{ width: 180 }}
            />
          </Form.Item>
          {exchange && (
            <Form.Item name="to_amount" label="Chega" rules={[{ required: true }]}>
              <InputNumber<number>
                min={0.01}
                step={100}
                precision={wholeUnits(toCurrency) ? 0 : 2}
                prefix={toCurrency}
                decimalSeparator=","
                style={{ width: 180 }}
              />
            </Form.Item>
          )}
          {exchange && (
            <Form.Item
              name="fee"
              label="Taxa mostrada"
              tooltip="Só para registro: a taxa já está dentro do que saiu."
            >
              <InputNumber<number>
                min={0}
                step={1}
                precision={2}
                prefix={fromCurrency}
                decimalSeparator=","
                style={{ width: 150 }}
              />
            </Form.Item>
          )}
          <Form.Item name="date" label="Data" rules={[{ required: true }]}>
            <DatePicker format="DD/MM/YYYY" allowClear={false} />
          </Form.Item>
        </Space>
        {rate !== null && (
          <div className="muted" style={{ marginTop: -8, marginBottom: 12, fontSize: 12 }}>
            Câmbio efetivo: 1 {toCurrency} = {formatCurrency(rate, fromCurrency)}
            {rate < 0.1 && ` (${formatCurrency(rate * 1000, fromCurrency)} por mil ${toCurrency})`}
          </div>
        )}
        <Form.Item name="note" label="Observação">
          <Input placeholder="Ex: iene para o Japão" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
