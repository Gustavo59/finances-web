import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DatePicker, Form, Input, InputNumber, Modal, Segmented, Select, Switch } from "antd";
import dayjs from "dayjs";
import { transactionsApi } from "../api/transactions";
import { installmentsApi } from "../api/installments";
import { categoriesApi } from "../api/categories";
import { goalsApi } from "../api/goals";
import { subcategoriesApi } from "../api/subcategories";
import { limitsApi } from "../api/limits";
import { tripsApi } from "../api/trips";
import { CURRENCIES } from "../utils/currency";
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
  const { accounts, wallets, allAccounts, selectedAccountId } = useAccounts();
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
  const limitsQuery = useQuery({ queryKey: ["limits"], queryFn: limitsApi.list });
  const accountLimits = (limitsQuery.data ?? []).filter((l) => l.account_id === accountId);
  const trips = useQuery({ queryKey: ["trips"], queryFn: tripsApi.list }).data ?? [];
  const isWallet = allAccounts.find((a) => a.id === accountId)?.kind === "wallet";
  const currency: string = Form.useWatch("currency", form) ?? "BRL";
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
        limit_id: transaction.limit_id ?? undefined,
        trip_id: transaction.trip_id ?? undefined,
        currency: transaction.currency,
        note: transaction.note ?? undefined,
      });
    } else {
      form.setFieldsValue({
        direction: "expense",
        installment: false,
        date: dayjs(),
        currency: "BRL",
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
          // A goal and a limit belong to one account; a verba is always in reais.
          if ("account_id" in changed) {
            form.setFieldValue("goal_id", undefined);
            form.setFieldValue("limit_id", undefined);
            if (allAccounts.find((a) => a.id === changed.account_id)?.kind !== "wallet")
              form.setFieldValue("currency", "BRL");
          }
          // A new transaction dated inside a trip comes tagged with it (still editable).
          if ("date" in changed && !transaction && changed.date && !form.getFieldValue("trip_id")) {
            const day = changed.date.format("YYYY-MM-DD");
            const trip = trips.find((t) => t.start_date <= day && day <= t.end_date);
            if (trip) form.setFieldValue("trip_id", trip.id);
          }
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
              limit_id: values.limit_id ?? null,
              trip_id: values.trip_id ?? null,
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
            limit_id: values.limit_id ?? null,
            trip_id: values.trip_id ?? null,
            currency: values.currency ?? "BRL",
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
          <InputNumber
            min={0.01}
            step={0.01}
            precision={currency === "JPY" || currency === "KRW" || currency === "CLP" ? 0 : 2}
            style={{ width: "100%" }}
            autoFocus
            addonAfter={
              isWallet ? (
                <Form.Item name="currency" noStyle>
                  <Select
                    style={{ width: 90 }}
                    options={CURRENCIES.map((c) => ({ value: c, label: c }))}
                  />
                </Form.Item>
              ) : undefined
            }
          />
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
            options={
              wallets.length === 0 || installment
                ? [
                    {
                      label: "Verbas",
                      options: accounts.map((a) => ({ value: a.id, label: a.name })),
                    },
                  ]
                : [
                    {
                      label: "Verbas",
                      options: accounts.map((a) => ({ value: a.id, label: a.name })),
                    },
                    {
                      label: "Carteiras",
                      options: wallets.map((a) => ({ value: a.id, label: a.name })),
                    },
                  ]
            }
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
        {accountLimits.length > 0 && direction === "expense" && (
          <Form.Item
            name="limit_id"
            label="Limite (opcional)"
            tooltip="Conta no teto mensal desse limite — ex.: Desejos para o que é fútil."
          >
            <Select
              allowClear
              placeholder="Não conta em limite"
              options={accountLimits.map((l) => ({ value: l.id, label: l.name }))}
            />
          </Form.Item>
        )}
        {trips.length > 0 && (
          <Form.Item name="trip_id" label="Viagem (opcional)">
            <Select
              allowClear
              placeholder="Nenhuma"
              options={trips.map((t) => ({ value: t.id, label: t.name }))}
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
