import { useEffect, useId, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AutoComplete,
  Button,
  Checkbox,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Segmented,
  Space,
  Switch,
  message,
} from "antd";
import { Select } from "./Select";
import { DownOutlined, RightOutlined } from "@ant-design/icons";
import type { InputNumberRef } from "@rc-component/input-number";
import dayjs from "dayjs";
import { transactionsApi } from "../api/transactions";
import { installmentsApi } from "../api/installments";
import { categoriesApi } from "../api/categories";
import { goalsApi } from "../api/goals";
import { subcategoriesApi } from "../api/subcategories";
import { limitsApi } from "../api/limits";
import { tripsApi } from "../api/trips";
import { CURRENCIES, formatCurrency, wholeUnits } from "../utils/currency";
import { useSubmitOnce } from "../hooks/useSubmitOnce";
import { useAccounts } from "../context/AccountContext";
import { matchesSearch, normalize } from "../utils/text";
import { CategorySelect } from "./CategorySelect";
import { formatMoney } from "./Money";
import type {
  InstallmentPurchase,
  InstallmentPurchaseInput,
  PastNote,
  Transaction,
  TransactionDirection,
  TransactionInput,
} from "../api/types";

/** What the form asks: a refund is an income marked as money back. */
type Kind = TransactionDirection | "refund";

/** The notes used before that match what is typed: those starting with it first, then the newest. */
function suggestNotes(
  past: PastNote[],
  direction: TransactionDirection,
  typed: string,
): PastNote[] {
  const text = normalize(typed.trim());
  if (!text) return [];
  const found = past.filter((p) => p.direction === direction && matchesSearch(p.note, text));
  const starts = (p: PastNote) => normalize(p.note).startsWith(text);
  return [...found.filter(starts), ...found.filter((p) => !starts(p))].slice(0, 8);
}

/** Global "Add Transaction" flow, opened from the header (see App.tsx), and
 * the edit form when `transaction` (TransactionsPage) or `purchase`, a whole
 * installment purchase (InstallmentsPage), is passed.
 *
 * The note suggests the ones used before; choosing one brings its category,
 * subcategory and limit of the last time, except where one was picked by hand.
 *
 * "Estorno" (money back from a purchase) is saved as an income with `refund`:
 * it is filed like the purchase, limit included, and takes from its spending.
 *
 * Laid out in two columns so it fits without scrolling: type and
 * "Parcelado", amount and date, account and category, limit and note.
 * Rarely used fields (trip, subcategory, goal) sit under "Mais opções".
 * A new one opens with the amount focused, in Pessoal (the account that
 * gets the rest of the salary) with its first limit (Desejos) chosen;
 * "Criar outro" keeps everything after saving except the amount and note, for
 * entering several in a row. The "Parcelado" toggle only shows up when
 * creating — an installment-linked transaction can't be edited here (the
 * backend rejects it), and a plain one can't become an installment purchase.
 */
export function AddTransactionModal({
  open,
  onClose,
  transaction = null,
  purchase = null,
}: {
  open: boolean;
  onClose: () => void;
  transaction?: Transaction | null;
  purchase?: InstallmentPurchase | null;
}) {
  const editing = Boolean(transaction || purchase);
  const { accounts, wallets, allAccounts, selectedAccountId } = useAccounts();
  const [form] = Form.useForm();
  // The Salvar button is outside the form: by its id it submits it, and so does Enter.
  const formId = useId();
  const once = useSubmitOnce(open);
  const amountRef = useRef<InputNumberRef>(null);
  const tripPicked = useRef(false);
  /** What was chosen by hand: a suggested note leaves it alone. */
  const picked = useRef({ category: false, limit: false });
  /** Each account's limit as it was left, for when it is chosen again. */
  const limitOf = useRef(new Map<string, { id?: string; picked: boolean }>());
  const lastAccount = useRef<string | undefined>(undefined);
  /** The suggestion the arrows are on: Enter takes it instead of saving. */
  const activeNote = useRef<unknown>(null);
  const notesOpen = useRef(false);
  const [again, setAgain] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  // Mounted on every page: one of these failing leaves a field empty, it doesn't take the page down.
  const subcategoriesQuery = useQuery({
    queryKey: ["subcategories"],
    queryFn: () => subcategoriesApi.list(),
    throwOnError: false,
  });
  const goalsQuery = useQuery({ queryKey: ["goals"], queryFn: goalsApi.list, throwOnError: false });
  const limitsQuery = useQuery({
    queryKey: ["limits"],
    queryFn: limitsApi.list,
    throwOnError: false,
  });
  const trips =
    useQuery({ queryKey: ["trips"], queryFn: tripsApi.list, throwOnError: false }).data ?? [];

  const pastNotes =
    useQuery({
      queryKey: ["transactions", "notes"],
      queryFn: transactionsApi.notes,
      enabled: open,
      throwOnError: false,
    }).data ?? [];

  const accountId: string | undefined = Form.useWatch("account_id", form);
  const categoryId = Form.useWatch("category_id", form);
  // A purchase being edited has neither switch on screen: it is always an expense in installments.
  const pickedDirection: Kind | undefined = Form.useWatch("direction", form);
  const direction = purchase ? "expense" : pickedDirection;
  // A refund takes from the spending: filed like the purchase it undoes.
  const spending = direction !== "income";
  const pickedInstallment: boolean = Form.useWatch("installment", form) ?? false;
  const installment = Boolean(purchase) || pickedInstallment;
  const amount: number | null | undefined = Form.useWatch("amount", form);
  const count: number | null | undefined = Form.useWatch("installment_count", form);
  const currency: string = Form.useWatch("currency", form) ?? "BRL";
  const tripId: string | undefined = Form.useWatch("trip_id", form);
  const accountGoals = (goalsQuery.data ?? []).filter((g) => g.account_id === accountId);
  const limitsOf = (id?: string) => (limitsQuery.data ?? []).filter((l) => l.account_id === id);
  const accountLimits = limitsOf(accountId);
  const isWallet = allAccounts.find((a) => a.id === accountId)?.kind === "wallet";
  const subcategoryOptions = (subcategoriesQuery.data ?? [])
    .filter((s) => s.category_id === categoryId)
    .map((s) => ({ value: s.id, label: s.name }));
  const trip = trips.find((t) => t.id === tripId);

  const note: string = Form.useWatch("note", form) ?? "";
  const suggestions = suggestNotes(pastNotes, spending ? "expense" : "income", note);
  const fillFrom = (past: PastNote) => {
    if (!picked.current.category && past.category_id) {
      form.setFieldValue("category_id", past.category_id);
      form.setFieldValue("subcategory_id", past.subcategory_id ?? undefined);
    }
    // A limit is of one account: another account's says nothing about this one.
    if (!picked.current.limit && past.account_id === accountId && spending) {
      form.setFieldValue("limit_id", past.limit_id ?? undefined);
    }
  };

  const categories =
    useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list, throwOnError: false }).data ??
    [];
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));

  // Pessoal: the account that gets the rest of the salary, else the one picked in the header.
  const defaultAccountId =
    accounts.find((a) => a.receives_remainder)?.id ??
    accounts.find((a) => normalize(a.name) === "pessoal")?.id ??
    selectedAccountId ??
    undefined;

  const focusAmount = () => setTimeout(() => amountRef.current?.focus(), 60);

  const done = (count = 1) => {
    if (again && !editing) {
      // Same settings, a fresh amount and note, ready to type.
      message.success(count > 1 ? "Parcelamento salvo" : "Transação salva");
      form.setFieldValue("amount", undefined);
      form.setFieldValue("note", undefined);
      picked.current = { category: false, limit: false };
      once.release();
      focusAmount();
    } else {
      onClose();
    }
  };

  const saveMutation = useMutation({
    mutationFn: (values: TransactionInput) =>
      transaction ? transactionsApi.update(transaction.id, values) : transactionsApi.create(values),
    onSuccess: () => done(),
  });

  const installmentMutation = useMutation({
    mutationFn: (values: InstallmentPurchaseInput) =>
      purchase ? installmentsApi.update(purchase.id, values) : installmentsApi.create(values),
    onSuccess: () => done(2),
  });

  useEffect(() => {
    if (!open) return;
    // Focus right away too: afterOpenChange only fires once the opening animation ends.
    focusAmount();
    form.resetFields();
    tripPicked.current = false;
    const source = transaction ?? purchase;
    picked.current = { category: Boolean(source?.category_id), limit: Boolean(source) };
    limitOf.current.clear();
    lastAccount.current = source?.account_id ?? defaultAccountId;
    if (purchase) {
      form.setFieldsValue({
        amount: Number(purchase.total_amount),
        installment_count: purchase.installment_count,
        account_id: purchase.account_id,
        date: dayjs(purchase.first_due_date),
        category_id: purchase.category_id ?? undefined,
        subcategory_id: purchase.subcategory_id ?? undefined,
        goal_id: purchase.goal_id ?? undefined,
        limit_id: purchase.limit_id ?? undefined,
        trip_id: purchase.trip_id ?? undefined,
        note: purchase.description,
      });
      setMoreOpen(Boolean(purchase.trip_id || purchase.subcategory_id || purchase.goal_id));
    } else if (transaction) {
      form.setFieldsValue({
        direction: transaction.refund ? "refund" : transaction.direction,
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
      setMoreOpen(
        Boolean(transaction.trip_id || transaction.subcategory_id || transaction.goal_id),
      );
    } else {
      const today = dayjs();
      const day = today.format("YYYY-MM-DD");
      form.setFieldsValue({
        direction: "expense",
        installment: false,
        date: today,
        currency: "BRL",
        account_id: defaultAccountId,
        limit_id: limitsOf(defaultAccountId)[0]?.id,
        trip_id: trips.find((t) => t.start_date <= day && day <= t.end_date)?.id,
      });
      setMoreOpen(false);
    }
    // Only when it opens (or switches between new and editing): the lists loading later
    // must not wipe what is being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, transaction, purchase]);

  /** The limit the account had here, or its first one, like when the form opens
   * (none when what is being edited moves to another verba: nobody chose it). */
  const restoreLimit = (id: string) => {
    const first = editing ? undefined : limitsOf(id)[0]?.id;
    const left = limitOf.current.get(id) ?? { id: first, picked: editing };
    picked.current.limit = left.picked;
    const counts = form.getFieldValue("direction") !== "income";
    form.setFieldValue("limit_id", counts ? left.id : undefined);
  };

  const accountOptions = [
    { label: "Verbas", options: accounts.map((a) => ({ value: a.id, label: a.name })) },
    ...(wallets.length > 0 && !installment
      ? [{ label: "Carteiras", options: wallets.map((a) => ({ value: a.id, label: a.name })) }]
      : []),
  ];

  const extras = [
    trip && `viagem: ${trip.name}`,
    form.getFieldValue("subcategory_id") && "subcategoria",
    form.getFieldValue("goal_id") && "meta",
  ].filter(Boolean);

  return (
    <Modal
      title={purchase ? "Editar parcelamento" : transaction ? "Editar transação" : "Nova transação"}
      open={open}
      onCancel={onClose}
      width={640}
      afterOpenChange={(visible) => visible && focusAmount()}
      footer={
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          {editing ? (
            <span />
          ) : (
            <Checkbox checked={again} onChange={(e) => setAgain(e.target.checked)}>
              Criar outro
            </Checkbox>
          )}
          <Space>
            <Button onClick={onClose}>Cancelar</Button>
            <Button
              type="primary"
              loading={saveMutation.isPending || installmentMutation.isPending}
              htmlType="submit"
              form={formId}
            >
              Salvar
            </Button>
          </Space>
        </div>
      }
    >
      <Form
        form={form}
        id={formId}
        layout="vertical"
        requiredMark={false}
        className="tx-form"
        onValuesChange={(changed) => {
          // Only clear the subcategory when the category changed on its own
          // (a prefill sets both together, so subcategory_id in the same batch means "leave it").
          if ("category_id" in changed && !("subcategory_id" in changed)) {
            form.setFieldValue("subcategory_id", undefined);
          }
          if ("category_id" in changed || "subcategory_id" in changed)
            picked.current.category = true;
          if ("limit_id" in changed) picked.current.limit = true;
          // A goal and a limit belong to one account; a verba is always in reais.
          if ("account_id" in changed) {
            const source = transaction ?? purchase;
            const back = source?.account_id === changed.account_id;
            form.setFieldValue("goal_id", (back && source?.goal_id) || undefined);
            const left = { id: form.getFieldValue("limit_id"), picked: picked.current.limit };
            if (lastAccount.current && spending) limitOf.current.set(lastAccount.current, left);
            lastAccount.current = changed.account_id;
            restoreLimit(changed.account_id);
            if (back && transaction) form.setFieldValue("currency", transaction.currency);
            else if (allAccounts.find((a) => a.id === changed.account_id)?.kind !== "wallet")
              form.setFieldValue("currency", "BRL");
          }
          // A new transaction dated inside a trip comes tagged with it (still editable).
          if ("trip_id" in changed) tripPicked.current = true;
          // The trip follows the day until it is picked by hand.
          if ("date" in changed && !editing && changed.date && !tripPicked.current) {
            const day = changed.date.format("YYYY-MM-DD");
            const inside = trips.find((t) => t.start_date <= day && day <= t.end_date);
            form.setFieldValue("trip_id", inside?.id);
          }
          if ("direction" in changed && accountId) {
            if (changed.direction !== "expense") form.setFieldValue("installment", false);
            if (changed.direction !== "income") {
              if (!spending) restoreLimit(accountId);
            } else {
              limitOf.current.set(accountId, {
                id: form.getFieldValue("limit_id"),
                picked: picked.current.limit,
              });
              form.setFieldValue("limit_id", undefined);
            }
          }
        }}
        onFinish={(values) => {
          if (!once.start()) return;
          if (installment) {
            installmentMutation.mutate(
              {
                account_id: values.account_id,
                category_id: values.category_id ?? null,
                subcategory_id: values.subcategory_id ?? null,
                goal_id: values.goal_id ?? null,
                limit_id: values.limit_id ?? null,
                trip_id: values.trip_id ?? null,
                description: values.note,
                total_amount: String(values.amount),
                installment_count: values.installment_count,
                first_due_date: values.date.format("YYYY-MM-DD"),
                note: values.note,
              },
              { onError: once.release },
            );
            return;
          }
          const { installment: _i, installment_count: _c, ...rest } = values;
          saveMutation.mutate(
            {
              ...rest,
              direction: values.direction === "expense" ? "expense" : "income",
              refund: values.direction === "refund",
              date: values.date.format("YYYY-MM-DD"),
              amount: String(values.amount),
              // An emptied field is sent as null: left out, the API would keep the old value.
              category_id: values.category_id ?? null,
              subcategory_id: values.subcategory_id ?? null,
              goal_id: values.goal_id ?? null,
              limit_id: values.limit_id ?? null,
              trip_id: values.trip_id ?? null,
              currency: values.currency ?? "BRL",
            },
            { onError: once.release },
          );
        }}
      >
        {!purchase && (
          <Row gutter={16} align="middle" style={{ marginBottom: 16 }}>
            <Col flex="auto">
              <Form.Item name="direction" noStyle>
                <Segmented<Kind>
                  block
                  options={[
                    { label: "Gasto", value: "expense" },
                    { label: "Receita", value: "income" },
                    { label: "Estorno", value: "refund" },
                  ]}
                />
              </Form.Item>
            </Col>
            {!transaction && direction === "expense" && !isWallet && (
              <Col flex="none">
                <Space size={8}>
                  <span className="muted">Parcelado</span>
                  <Form.Item name="installment" valuePropName="checked" noStyle>
                    <Switch size="small" />
                  </Form.Item>
                </Space>
              </Col>
            )}
          </Row>
        )}

        {direction === "refund" && (
          <div className="muted" style={{ marginTop: -6, marginBottom: 12, fontSize: 13 }}>
            Dinheiro de volta de uma compra: diminui o gasto da categoria e do limite escolhidos.
          </div>
        )}

        <Row gutter={16}>
          <Col span={installment ? 8 : 12}>
            <Form.Item
              name="amount"
              label={installment ? "Valor total" : "Valor"}
              rules={[{ required: true, message: "Informe o valor" }]}
            >
              <InputNumber<number>
                ref={amountRef}
                min={0.01}
                step={0.01}
                precision={wholeUnits(currency) ? 0 : 2}
                decimalSeparator=","
                prefix={isWallet ? undefined : "R$"}
                style={{ width: "100%" }}
                size="large"
                addonAfter={
                  isWallet ? (
                    <Form.Item name="currency" noStyle>
                      <Select
                        style={{ width: 86 }}
                        options={CURRENCIES.map((c) => ({ value: c, label: c }))}
                      />
                    </Form.Item>
                  ) : undefined
                }
              />
            </Form.Item>
          </Col>
          {installment && (
            <Col span={6}>
              <Form.Item
                name="installment_count"
                label="Parcelas"
                initialValue={2}
                rules={[{ required: true }]}
              >
                <InputNumber min={2} max={48} size="large" style={{ width: "100%" }} suffix="x" />
              </Form.Item>
            </Col>
          )}
          <Col span={installment ? 10 : 12}>
            <Form.Item
              name="date"
              label={installment ? "1ª parcela" : "Data"}
              rules={[{ required: true }]}
            >
              <DatePicker
                style={{ width: "100%" }}
                size="large"
                format="DD/MM/YYYY"
                allowClear={false}
              />
            </Form.Item>
          </Col>
        </Row>
        {installment && amount && count ? (
          <div className="muted" style={{ marginTop: -6, marginBottom: 12, fontSize: 13 }}>
            {count}x de {formatMoney(amount / count)}
          </div>
        ) : null}

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="account_id"
              label={installment ? "Verba" : "Verba ou carteira"}
              rules={[{ required: true }]}
              extra={
                transaction && currency !== transaction.currency
                  ? `Era ${formatCurrency(transaction.amount, transaction.currency)}: confira o valor na moeda nova.`
                  : undefined
              }
            >
              <Select placeholder="Selecione a verba" options={accountOptions} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="category_id" label="Categoria">
              <CategorySelect />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          {spending && accountLimits.length > 0 && (
            <Col span={12}>
              <Form.Item
                name="limit_id"
                label="Limite"
                tooltip="Conta no teto mensal desse limite — ex.: Desejos para o que é fútil."
              >
                <Select
                  allowClear
                  placeholder="Não conta em limite"
                  options={accountLimits.map((l) => ({ value: l.id, label: l.name }))}
                />
              </Form.Item>
            </Col>
          )}
          <Col span={spending && accountLimits.length > 0 ? 12 : 24}>
            <Form.Item
              name="note"
              label={installment ? "Descrição" : "Nota"}
              rules={installment ? [{ required: true, message: "Descreva a compra" }] : undefined}
            >
              <AutoComplete
                options={suggestions.map((past) => ({
                  value: past.note,
                  label: (
                    <div className="note-option">
                      <span className="note-option__text">{past.note}</span>
                      <span className="muted">{categoryName.get(past.category_id ?? "")}</span>
                    </div>
                  ),
                  past,
                }))}
                // Tab and Enter only take a suggestion the arrows reached.
                defaultActiveFirstOption={false}
                onActive={(value: unknown) => {
                  activeNote.current = value;
                }}
                onOpenChange={(visible) => {
                  notesOpen.current = visible;
                  if (!visible) activeNote.current = null;
                }}
                onInputKeyDown={(e) => {
                  if (e.key === "Enter" && notesOpen.current && activeNote.current != null)
                    e.preventDefault();
                }}
                onSelect={(_, option) => {
                  fillFrom(option.past);
                }}
              >
                {/* Without "off" antd says "new-password" and password managers step in. */}
                <Input autoComplete="off" placeholder="Ex: Uber para o trabalho" />
              </AutoComplete>
            </Form.Item>
          </Col>
        </Row>

        <Button
          type="link"
          size="small"
          style={{ padding: 0 }}
          icon={moreOpen ? <DownOutlined /> : <RightOutlined />}
          onClick={() => setMoreOpen((v) => !v)}
        >
          Mais opções
          {!moreOpen && extras.length > 0 && (
            <span className="muted" style={{ marginLeft: 6 }}>
              ({extras.join(" · ")})
            </span>
          )}
        </Button>
        <div style={{ display: moreOpen ? "block" : "none", marginTop: 12 }}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="trip_id" label="Viagem">
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder={trips.length === 0 ? "Nenhuma viagem criada" : "Nenhuma"}
                  disabled={trips.length === 0}
                  options={trips.map((t) => ({ value: t.id, label: t.name }))}
                />
              </Form.Item>
            </Col>
            {subcategoryOptions.length > 0 && (
              <Col span={12}>
                <Form.Item name="subcategory_id" label="Subcategoria">
                  <Select allowClear placeholder="Nenhuma" options={subcategoryOptions} />
                </Form.Item>
              </Col>
            )}
            {accountGoals.length > 0 && (
              <Col span={12}>
                <Form.Item
                  name="goal_id"
                  label="Meta"
                  tooltip="O valor entra ou sai só desta meta; sem meta, ele é dividido entre as metas da verba pelas porcentagens."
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
              </Col>
            )}
          </Row>
        </div>
      </Form>
    </Modal>
  );
}
