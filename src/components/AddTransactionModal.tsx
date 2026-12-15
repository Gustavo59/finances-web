import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DatePicker, Form, Input, InputNumber, Modal, Segmented, Select, Switch } from "antd";
import dayjs from "dayjs";
import { transactionsApi } from "../api/transactions";
import { installmentsApi } from "../api/installments";
import { categoriesApi } from "../api/categories";
import { goalsApi } from "../api/goals";
import { subcategoriesApi } from "../api/subcategories";
import { useAccounts } from "../context/AccountContext";
import type { Transaction, TransactionDirection, TransactionInput } from "../api/types";

/** Global "Add Transaction" flow, opened from the button in the app header
 * (see App.tsx) so it's reachable from any page — mirrors Wallet by
 * BudgetBakers, where "Record" lives in the header rather than being local
 * to one page. Includes its own Account select (defaulting to whatever's
 * selected in AccountContext) since, unlike the old page-local version,
 * this can be opened from pages that aren't scoped to a single account
 * view.
 *
 * Doubles as the edit form when `transaction` is passed (used by
 * TransactionsPage) — same fields, same validation, just create vs. update
 * underneath. The "Parcelado?" toggle only ever shows up when creating —
 * an installment-linked transaction can't be edited here (the backend
 * rejects it), and a plain transaction can't be turned into an installment
 * purchase after the fact.
 */
export function AddTransactionModal({
  open,
  onClose,
  transaction = null,
}: {
  open: boolean;
  onClose: () => void;
  transaction?: Transaction | null;
}) {
  const { accounts, selectedAccountId } = useAccounts();
  const queryClient = useQueryClient();
  const [form] = Form.useForm();

  const categoriesQuery = useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list });
  const subcategoriesQuery = useQuery({
    queryKey: ["subcategories"],
    queryFn: () => subcategoriesApi.list(),
  });
  const goalsQuery = useQuery({ queryKey: ["goals"], queryFn: goalsApi.list });
  const accountId: string | undefined = Form.useWatch("account_id", form);
  const accountGoals = (goalsQuery.data ?? []).filter((g) => g.account_id === accountId);
  const categoryId = Form.useWatch("category_id", form);
  const direction: TransactionDirection | undefined = Form.useWatch("direction", form);
  const installment: boolean = Form.useWatch("installment", form) ?? false;
  const subcategoryOptions = (subcategoriesQuery.data ?? [])
    .filter((s) => s.category_id === categoryId)
    .map((s) => ({ value: s.id, label: s.name }));

  const saveMutation = useMutation({
    mutationFn: (values: TransactionInput) =>
      transaction ? transactionsApi.update(transaction.id, values) : transactionsApi.create(values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    },
  });

  const installmentMutation = useMutation({
    mutationFn: installmentsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["installment-purchases"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    },
  });

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (transaction) {
      form.setFieldsValue({
        direction: transaction.direction,
        amount: Number(transaction.amount),
        account_id: transaction.account_id,
        date: dayjs(transaction.date),
        category_id: transaction.category_id ?? undefined,
        subcategory_id: transaction.subcategory_id ?? undefined,
        goal_id: transaction.goal_id ?? undefined,
        note: transaction.note ?? undefined,
      });
    } else {
      form.setFieldsValue({
        direction: "expense",
        installment: false,
        date: dayjs(),
        account_id: selectedAccountId ?? undefined,
      });
    }
  }, [open, transaction, selectedAccountId, form]);

  return (
    <Modal
      title={transaction ? "Editar transação" : "Nova transação"}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={saveMutation.isPending || installmentMutation.isPending}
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
          // A goal belongs to one account.
          if ("account_id" in changed) form.setFieldValue("goal_id", undefined);
          if ("direction" in changed && changed.direction !== "expense") {
            form.setFieldValue("installment", false);
          }
        }}
        onFinish={(values) => {
          if (values.installment) {
            installmentMutation.mutate({
              account_id: values.account_id,
              category_id: values.category_id,
              subcategory_id: values.subcategory_id,
              goal_id: values.goal_id ?? null,
              description: values.note,
              total_amount: String(values.amount),
              installment_count: values.installment_count,
              first_due_date: values.date.format("YYYY-MM-DD"),
              note: values.note,
            });
            return;
          }
          saveMutation.mutate({
            ...values,
            date: values.date.format("YYYY-MM-DD"),
            amount: String(values.amount),
            goal_id: values.goal_id ?? null,
          });
        }}
      >
        <Form.Item name="direction" label="Tipo" rules={[{ required: true }]}>
          <Segmented<TransactionDirection>
            block
            options={[
              { label: "Gasto", value: "expense" },
              { label: "Receita", value: "income" },
            ]}
          />
        </Form.Item>
        {!transaction && direction === "expense" && (
          <Form.Item name="installment" label="Parcelado?" valuePropName="checked">
            <Switch />
          </Form.Item>
        )}
        <Form.Item
          name="amount"
          label={installment ? "Valor total" : "Valor"}
          rules={[{ required: true }]}
        >
          <InputNumber min={0.01} step={0.01} precision={2} style={{ width: "100%" }} autoFocus />
        </Form.Item>
        {installment && (
          <Form.Item
            name="installment_count"
            label="Número de parcelas"
            initialValue={2}
            rules={[{ required: true }]}
          >
            <InputNumber min={2} max={48} style={{ width: "100%" }} />
          </Form.Item>
        )}
        <Form.Item name="account_id" label="Conta" rules={[{ required: true }]}>
          <Select
            placeholder="Selecione a conta"
            options={accounts.map((account) => ({ value: account.id, label: account.name }))}
          />
        </Form.Item>
        <Form.Item
          name="date"
          label={installment ? "Data da 1ª parcela" : "Data"}
          rules={[{ required: true }]}
        >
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
        {accountGoals.length > 0 && (
          <Form.Item
            name="goal_id"
            label="Meta (opcional)"
            tooltip="O valor entra ou sai só desta meta; sem meta, ele é dividido entre as metas da conta pelas porcentagens."
          >
            <Select
              allowClear
              placeholder="Nenhuma (dividido entre as metas)"
              options={accountGoals.map((g) => ({
                value: g.id,
                label: `${g.icon ? `${g.icon} ` : ""}${g.name}`,
              }))}
            />
          </Form.Item>
        )}
        <Form.Item
          name="note"
          label={installment ? "Descrição" : "Nota"}
          rules={installment ? [{ required: true }] : undefined}
        >
          <Input placeholder="Ex: Uber para o trabalho" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
