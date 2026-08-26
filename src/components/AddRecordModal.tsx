import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DatePicker, Form, Input, InputNumber, Modal, Segmented, Select } from "antd";
import dayjs from "dayjs";
import { recordsApi } from "../api/records";
import { categoriesApi } from "../api/categories";
import { subcategoriesApi } from "../api/subcategories";
import { useAccounts } from "../context/AccountContext";
import { PAYMENT_TYPE_LABELS } from "../utils/paymentTypes";
import type { LedgerRecord, RecordDirection, RecordInput } from "../api/types";

/** Global "Add Record" flow, opened from the button in the app header (see
 * App.tsx) so it's reachable from any page — mirrors Wallet by BudgetBakers,
 * where "Record" lives in the header rather than being local to one page.
 * Includes its own Account select (defaulting to whatever's selected in
 * AccountContext) since, unlike the old Records-page-local version, this
 * can be opened from pages that aren't scoped to a single account view.
 *
 * Doubles as the edit form when `record` is passed (used by RecordsPage) —
 * same fields, same validation, just create vs. update underneath.
 */
export function AddRecordModal({
  open,
  onClose,
  record = null,
}: {
  open: boolean;
  onClose: () => void;
  record?: LedgerRecord | null;
}) {
  const { accounts, selectedAccountId } = useAccounts();
  const queryClient = useQueryClient();
  const [form] = Form.useForm();

  const categoriesQuery = useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list });
  const subcategoriesQuery = useQuery({
    queryKey: ["subcategories"],
    queryFn: () => subcategoriesApi.list(),
  });
  const categoryId = Form.useWatch("category_id", form);
  const subcategoryOptions = (subcategoriesQuery.data ?? [])
    .filter((s) => s.category_id === categoryId)
    .map((s) => ({ value: s.id, label: s.name }));

  const saveMutation = useMutation({
    mutationFn: (values: RecordInput) =>
      record ? recordsApi.update(record.id, values) : recordsApi.create(values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["records"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    },
  });

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (record) {
      form.setFieldsValue({
        direction: record.direction,
        amount: Number(record.amount),
        account_id: record.account_id,
        date: dayjs(record.date),
        category_id: record.category_id ?? undefined,
        subcategory_id: record.subcategory_id ?? undefined,
        payment_type: record.payment_type,
        note: record.note ?? undefined,
      });
    } else {
      form.setFieldsValue({
        direction: "expense",
        payment_type: "other",
        date: dayjs(),
        account_id: selectedAccountId ?? undefined,
      });
    }
  }, [open, record, selectedAccountId, form]);

  return (
    <Modal
      title={record ? "Editar record" : "Add record"}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={saveMutation.isPending}
    >
      <Form
        form={form}
        layout="vertical"
        onValuesChange={(changed) => {
          // Only clear the subcategory when the category changed on its own
          // (the user picked a different one) — a programmatic
          // setFieldsValue during prefill sets both together, so
          // subcategory_id being part of the same batch means "leave it".
          if ("category_id" in changed && !("subcategory_id" in changed)) {
            form.setFieldValue("subcategory_id", undefined);
          }
        }}
        onFinish={(values) =>
          saveMutation.mutate({
            ...values,
            date: values.date.format("YYYY-MM-DD"),
            amount: String(values.amount),
          })
        }
      >
        <Form.Item name="direction" label="Tipo" rules={[{ required: true }]}>
          <Segmented<RecordDirection>
            block
            options={[
              { label: "Gasto", value: "expense" },
              { label: "Receita", value: "income" },
            ]}
          />
        </Form.Item>
        <Form.Item name="amount" label="Valor" rules={[{ required: true }]}>
          <InputNumber min={0.01} step={0.01} precision={2} style={{ width: "100%" }} autoFocus />
        </Form.Item>
        <Form.Item name="account_id" label="Conta" rules={[{ required: true }]}>
          <Select
            placeholder="Selecione a conta"
            options={accounts.map((account) => ({ value: account.id, label: account.name }))}
          />
        </Form.Item>
        <Form.Item name="date" label="Data" rules={[{ required: true }]}>
          <DatePicker style={{ width: "100%" }} format="DD/MM/YYYY" />
        </Form.Item>
        <Form.Item name="category_id" label="Categoria">
          <Select
            allowClear
            placeholder="Selecione"
            options={categoriesQuery.data?.map((c) => ({ value: c.id, label: c.name }))}
          />
        </Form.Item>
        <Form.Item name="subcategory_id" label="Subcategoria (opcional)">
          <Select
            allowClear
            disabled={!categoryId}
            placeholder={categoryId ? "Selecione" : "Escolha uma categoria primeiro"}
            options={subcategoryOptions}
          />
        </Form.Item>
        <Form.Item name="payment_type" label="Forma de pagamento">
          <Select
            options={Object.entries(PAYMENT_TYPE_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
          />
        </Form.Item>
        <Form.Item name="note" label="Nota">
          <Input placeholder="Ex: Uber para o trabalho" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
