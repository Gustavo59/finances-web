import { useMutation, useQuery } from "@tanstack/react-query";
import { Form, Modal, message } from "antd";
import { Select } from "./Select";
import { categoriesApi } from "../api/categories";
import { limitsApi } from "../api/limits";
import { transactionsApi } from "../api/transactions";
import { tripsApi } from "../api/trips";
import type { Transaction, TransactionInput } from "../api/types";
import { matchesSearch } from "../utils/text";

/** "Takes it off", apart from a field left alone. */
const NONE = "none";

interface BulkValues {
  category_id?: string;
  limit_id?: string;
  trip_id?: string;
}

/** A limit counts spending, and the refunds that take from it. */
const isSpending = (t: Transaction) => t.direction === "expense" || t.refund;

/** What to send for one row: only what changes in it. A limit is of one
 * account and only of spending, so the other rows keep theirs. */
function patchFor(
  t: Transaction,
  values: BulkValues,
  limitAccount?: string,
): Partial<TransactionInput> {
  const patch: Partial<TransactionInput> = {};
  const picked = (value?: string) => (value === NONE ? null : value);
  if (values.category_id && picked(values.category_id) !== t.category_id)
    patch.category_id = picked(values.category_id);
  if (values.trip_id && picked(values.trip_id) !== t.trip_id)
    patch.trip_id = picked(values.trip_id);
  const fits = !limitAccount || (t.account_id === limitAccount && isSpending(t));
  if (values.limit_id && fits && picked(values.limit_id) !== t.limit_id)
    patch.limit_id = picked(values.limit_id);
  return patch;
}

/** Sets the category, limit or trip of every selected transaction at once;
 * a field left empty changes nothing. */
export function BulkEditModal({
  open,
  transactions,
  onClose,
  onDone,
}: {
  open: boolean;
  transactions: Transaction[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [form] = Form.useForm<BulkValues>();
  const values = Form.useWatch((all: BulkValues) => all, form) ?? {};
  const categories = useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list }).data ?? [];
  const limits = useQuery({ queryKey: ["limits"], queryFn: limitsApi.list }).data ?? [];
  const trips = useQuery({ queryKey: ["trips"], queryFn: tripsApi.list }).data ?? [];

  const limitAccount = limits.find((l) => l.id === values.limit_id)?.account_id;
  const usable = limits.filter((l) => transactions.some((t) => t.account_id === l.account_id));
  const fitting = transactions.filter((t) => t.account_id === limitAccount && isSpending(t)).length;
  const patches = transactions
    .map((t) => ({ id: t.id, patch: patchFor(t, values, limitAccount) }))
    .filter(({ patch }) => Object.keys(patch).length > 0);
  const plural = (n: number) => `${n} ${n === 1 ? "transação" : "transações"}`;

  const save = useMutation({
    // Each on its own: one that fails doesn't hide what happened to the others.
    mutationFn: async () => {
      const results = await Promise.allSettled(
        patches.map(({ id, patch }) => transactionsApi.update(id, patch)),
      );
      const failed = results.filter((r) => r.status === "rejected").length;
      if (failed > 0) throw new Error(`${plural(failed)} de ${results.length} não mudaram.`);
      return results.length;
    },
    onSuccess: (count) => {
      message.success(`${plural(count)} ${count === 1 ? "alterada" : "alteradas"}`);
      onDone();
    },
  });

  return (
    <Modal
      title={`Editar ${plural(transactions.length)}`}
      open={open}
      onCancel={onClose}
      onOk={() => save.mutate()}
      okText={patches.length > 0 ? `Mudar ${plural(patches.length)}` : "Mudar"}
      okButtonProps={{ disabled: patches.length === 0 }}
      confirmLoading={save.isPending}
      afterOpenChange={(visible) => !visible && form.resetFields()}
    >
      <Form form={form} layout="vertical" className="tx-form">
        <Form.Item name="category_id" label="Categoria">
          <Select
            allowClear
            showSearch={{
              filterOption: (input, option) => matchesSearch(String(option?.label ?? ""), input),
            }}
            placeholder="Não mudar"
            options={[
              { value: NONE, label: "Sem categoria" },
              ...categories.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </Form.Item>
        {usable.length > 0 && (
          <Form.Item
            name="limit_id"
            label="Limite"
            extra={
              limitAccount && fitting < transactions.length
                ? `Vale só para os gastos da verba dele: ${fitting} de ${transactions.length}.`
                : undefined
            }
          >
            <Select
              allowClear
              placeholder="Não mudar"
              options={[
                { value: NONE, label: "Não conta em limite" },
                ...usable.map((l) => ({ value: l.id, label: l.name })),
              ]}
            />
          </Form.Item>
        )}
        {trips.length > 0 && (
          <Form.Item name="trip_id" label="Viagem">
            <Select
              allowClear
              placeholder="Não mudar"
              options={[
                { value: NONE, label: "Nenhuma" },
                ...trips.map((t) => ({ value: t.id, label: t.name })),
              ]}
            />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}
