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
import { formatMoney } from "./Money";

interface TransferFormValues {
  from_account_id: string;
  to_account_id: string;
  amount: number;
  date: Dayjs;
  note?: string;
}

export interface TransferDefaults {
  from_account_id?: string;
  to_account_id?: string;
  amount?: number;
}

/** New transfer between accounts (budgets), or edit one (`transfer`): only
 * amount, date and note can change. Picking a destination that is negative
 * offers to cover exactly what it owes. */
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
  const { accounts } = useAccounts();
  const queryClient = useQueryClient();
  const [form] = Form.useForm<TransferFormValues>();
  const budgets = useQuery({
    queryKey: ["dashboard", "budgets"],
    queryFn: budgetsApi.overview,
    enabled: open,
  }).data;
  const balanceOf = (id?: string) =>
    Number(budgets?.budgets.find((b) => b.account_id === id)?.balance ?? 0);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue(
      transfer
        ? {
            from_account_id: transfer.from_account_id,
            to_account_id: transfer.to_account_id,
            amount: Number(transfer.amount),
            date: dayjs(transfer.date),
            note: transfer.note ?? undefined,
          }
        : { ...defaults, date: dayjs() },
    );
  }, [open, transfer, defaults, form]);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["transfers"] });
    queryClient.invalidateQueries({ queryKey: ["transactions"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    onClose();
  };

  const saveMutation = useMutation({
    mutationFn: (values: TransferFormValues) => {
      const body = {
        amount: values.amount.toFixed(2),
        date: values.date.format("YYYY-MM-DD"),
        note: values.note?.trim() || null,
      };
      return transfer
        ? transfersApi.update(transfer.id, body)
        : transfersApi.create({
            ...body,
            from_account_id: values.from_account_id,
            to_account_id: values.to_account_id,
          });
    },
    onSuccess: refresh,
  });
  const removeMutation = useMutation({ mutationFn: transfersApi.remove, onSuccess: refresh });

  const toId = Form.useWatch("to_account_id", form);
  const fromId = Form.useWatch("from_account_id", form);
  const owed = -balanceOf(toId);
  const options = accounts.map((a) => ({
    value: a.id,
    label: `${a.name} (${formatMoney(balanceOf(a.id))})`,
  }));

  return (
    <Modal
      title={transfer ? "Editar transferência" : "Transferir entre verbas"}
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
      <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate(values)}>
        <Form.Item name="from_account_id" label="De" rules={[{ required: true }]}>
          <Select options={options} disabled={!!transfer} placeholder="Verba que cede" />
        </Form.Item>
        <Form.Item
          name="to_account_id"
          label="Para"
          dependencies={["from_account_id"]}
          rules={[
            { required: true },
            {
              validator: (_, value) =>
                value && value === fromId
                  ? Promise.reject(new Error("Escolha outra verba"))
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
          <Select options={options} disabled={!!transfer} placeholder="Verba que recebe" />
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
        <Form.Item name="note" label="Observação">
          <Input placeholder="Ex: cobrir o videogame" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
