import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ActiveFilters } from "../components/ActiveFilters";
import { PageHeader } from "../components/PageHeader";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Alert,
  Button,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Segmented,
  Space,
  Spin,
  Tag,
  Typography,
} from "antd";
import { Select } from "../components/Select";
import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { categoriesApi } from "../api/categories";
import { recurrencesApi } from "../api/recurrences";
import { subcategoriesApi } from "../api/subcategories";
import { useUrlState } from "../hooks/useUrlState";
import { monthlyShare } from "../utils/recurrence";
import type { Recurrence, TransactionDirection } from "../api/types";
import { useAccounts } from "../context/AccountContext";
import { Money, formatMoney } from "../components/Money";
import { formatMonth } from "../utils/budgets";
import { matchesSearch } from "../utils/text";

interface RecurrenceFormValues {
  direction: TransactionDirection;
  description: string;
  amount: number;
  account_id: string;
  day_of_month: number;
  category_id?: string;
  subcategory_id?: string;
  start_month: Dayjs;
  end_month?: Dayjs | null;
  interval_months: number;
}

/** First month a new recurrence should start: this one if its day is still ahead, else the next. */
function defaultStart(day: number): Dayjs {
  const today = dayjs();
  const month = today.startOf("month");
  return Math.min(day, month.daysInMonth()) > today.date() ? month : month.add(1, "month");
}

/** Recurring bills (rent, subscriptions) and income: each launches itself as a
 * transaction on its day; the ones still ahead count in the budgets. */
export function RecurringPage() {
  const { accounts } = useAccounts();
  const [editing, setEditing] = useState<Recurrence | "new" | null>(null);
  const [form] = Form.useForm<RecurrenceFormValues>();

  const [search, setSearch] = useUrlState<string>("busca", "");
  const [accountFilter, setAccountFilter] = useUrlState<string>("verba", "all");
  const [directionFilter, setDirectionFilter] = useUrlState<"all" | TransactionDirection>(
    "tipo",
    "all",
  );
  const clearFilters = () => {
    setSearch("");
    setAccountFilter("all");
    setDirectionFilter("all");
  };
  const filtering = search.trim() !== "" || accountFilter !== "all" || directionFilter !== "all";

  const { data: recurrences = [], isLoading } = useQuery({
    queryKey: ["recurrences"],
    queryFn: recurrencesApi.list,
  });
  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: categoriesApi.list,
  });
  const { data: subcategories = [] } = useQuery({
    queryKey: ["subcategories"],
    queryFn: () => subcategoriesApi.list(),
  });
  const accountById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const subcategoryById = useMemo(
    () => new Map(subcategories.map((s) => [s.id, s])),
    [subcategories],
  );

  const open = (rec: Recurrence | "new") => {
    form.resetFields();
    if (rec === "new") {
      form.setFieldsValue({
        direction: "expense",
        interval_months: 1,
        day_of_month: 10,
        start_month: defaultStart(10),
        account_id: accounts[0]?.id,
      });
    } else {
      form.setFieldsValue({
        direction: rec.direction,
        description: rec.description,
        amount: Number(rec.amount),
        account_id: rec.account_id,
        day_of_month: rec.day_of_month,
        category_id: rec.category_id ?? undefined,
        subcategory_id: rec.subcategory_id ?? undefined,
        start_month: dayjs(rec.start_month),
        end_month: rec.end_month ? dayjs(rec.end_month) : null,
        interval_months: rec.interval_months ?? 1,
      });
    }
    setEditing(rec);
  };

  // Coming from a link to one of them (the dashboard's commitments): opens it, once.
  const location = useLocation();
  const navigate = useNavigate();
  const linked = recurrences.find(
    (r) => r.id === (location.state as { open?: string } | null)?.open,
  );
  useEffect(() => {
    if (!linked) return;
    open(linked);
    void navigate(".", { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked]);

  const saveMutation = useMutation({
    mutationFn: (values: RecurrenceFormValues) => {
      const body = {
        direction: values.direction,
        description: values.description.trim(),
        amount: values.amount.toFixed(2),
        day_of_month: values.day_of_month,
        category_id: values.category_id ?? null,
        subcategory_id: values.subcategory_id ?? null,
        start_month: values.start_month.startOf("month").format("YYYY-MM-DD"),
        end_month: values.end_month ? values.end_month.startOf("month").format("YYYY-MM-DD") : null,
        interval_months: values.interval_months,
      };
      return editing === "new"
        ? recurrencesApi.create({ ...body, account_id: values.account_id })
        : recurrencesApi.update(editing!.id, body);
    },
    onSuccess: () => {
      setEditing(null);
    },
  });
  const removeMutation = useMutation({ mutationFn: recurrencesApi.remove });

  const categoryId = Form.useWatch("category_id", form);
  const startMonth = Form.useWatch("start_month", form);
  const day = Form.useWatch("day_of_month", form);
  const yearly = Form.useWatch("interval_months", form) === 12;
  const launchesNow =
    editing === "new" &&
    startMonth &&
    day &&
    startMonth
      .startOf("month")
      .date(Math.min(day, startMonth.daysInMonth()))
      .isBefore(dayjs().add(1, "day"), "day");

  // Now: started by this month and still launching. Ahead: start in a later month
  // (only the projection counts them). Ended: nothing left to launch.
  const thisMonth = dayjs().startOf("month").format("YYYY-MM-DD");
  const shown = recurrences.filter(
    (r) =>
      (accountFilter === "all" || r.account_id === accountFilter) &&
      (directionFilter === "all" || r.direction === directionFilter) &&
      (search.trim() === "" ||
        matchesSearch(
          [
            r.description,
            categoryById.get(r.category_id ?? "")?.name,
            subcategoryById.get(r.subcategory_id ?? "")?.name,
          ].join(" "),
          search.trim(),
        )),
  );
  const ended = shown.filter((r) => r.next_date === null);
  const current = shown.filter((r) => r.next_date !== null && r.start_month <= thisMonth);
  const ahead = shown.filter((r) => r.next_date !== null && r.start_month > thisMonth);
  const aheadByMonth = [...new Set(ahead.map((r) => r.start_month))]
    .sort()
    .map((month) => ({ month, items: ahead.filter((r) => r.start_month === month) }));
  const total = (list: Recurrence[], direction: TransactionDirection) =>
    list.filter((r) => r.direction === direction).reduce((sum, r) => sum + monthlyShare(r), 0);
  const monthlyBills = total(current, "expense");
  const monthlyIncome = total(current, "income");

  const renderRow = (r: Recurrence) => {
    const account = accountById.get(r.account_id);
    const category = r.category_id ? categoryById.get(r.category_id) : undefined;
    const sub = r.subcategory_id ? subcategoryById.get(r.subcategory_id) : undefined;
    return (
      <div key={r.id} className="list-row" style={{ cursor: "pointer" }} onClick={() => open(r)}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 500 }}>
            <button type="button" className="text-button">
              {r.description}
            </button>
          </div>
          <Space size={4} wrap style={{ marginTop: 2 }}>
            {account && <Tag bordered={false}>{account.name}</Tag>}
            {category && (
              <Tag bordered={false}>{sub ? `${category.name} › ${sub.name}` : category.name}</Tag>
            )}
            <Tag>
              {r.interval_months === 12
                ? `todo ano em ${String(r.day_of_month).padStart(2, "0")}/${r.start_month.slice(5, 7)}`
                : `dia ${r.day_of_month}`}{" "}
              · desde {formatMonth(r.start_month)}
              {r.end_month ? ` até ${formatMonth(r.end_month)}` : ""}
            </Tag>
            {r.next_date ? (
              <Tag bordered={false}>próximo: {dayjs(r.next_date).format("DD/MM/YYYY")}</Tag>
            ) : (
              <Tag>encerrada</Tag>
            )}
          </Space>
        </div>
        <Money value={r.direction === "expense" ? `-${r.amount}` : r.amount} flow />
        <Popconfirm
          title="Excluir recorrência?"
          description="Para de lançar. As transações já lançadas continuam."
          onConfirm={(e) => {
            e?.stopPropagation();
            removeMutation.mutate(r.id);
          }}
          onCancel={(e) => e?.stopPropagation()}
        >
          <Button danger type="text" onClick={(e) => e.stopPropagation()}>
            Excluir
          </Button>
        </Popconfirm>
      </div>
    );
  };

  return (
    <div>
      <PageHeader
        title="Contas recorrentes"
        subtitle={
          <>
            Cada uma é lançada sozinha como transação no dia dela. As ainda não lançadas deste mês
            contam em “Falta pagar”; as dos meses seguintes, na projeção.
            {current.length > 0 && (
              <>
                {" "}
                {filtering ? "Nas contas abaixo" : "Pagando hoje"}:{" "}
                <b>{formatMoney(monthlyBills)}</b> por mês em contas
                {monthlyIncome > 0 && (
                  <>
                    {" "}
                    e <b>{formatMoney(monthlyIncome)}</b> em receitas
                  </>
                )}
                .
              </>
            )}
          </>
        }
        actions={
          <>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => open("new")}
              disabled={accounts.length === 0}
            >
              Nova recorrência
            </Button>
          </>
        }
      />

      {recurrences.length > 0 && (
        <Space wrap className="filter-bar">
          <Input
            prefix={<SearchOutlined />}
            placeholder="Buscar"
            aria-label="Buscar conta recorrente"
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 200 }}
          />
          <Segmented<"all" | TransactionDirection>
            value={directionFilter}
            onChange={setDirectionFilter}
            options={[
              { label: "Todas", value: "all" },
              { label: "Contas", value: "expense" },
              { label: "Receitas", value: "income" },
            ]}
          />
          <Select
            value={accountFilter}
            aria-label="Verba"
            onChange={setAccountFilter}
            style={{ minWidth: 180 }}
            options={[
              { value: "all", label: "Todas as verbas" },
              ...accounts.map((a) => ({ value: a.id, label: a.name })),
            ]}
          />
        </Space>
      )}

      <ActiveFilters
        onClear={clearFilters}
        filters={[
          search !== "" && { key: "busca", label: `“${search}”`, onRemove: () => setSearch("") },
          directionFilter !== "all" && {
            key: "tipo",
            label: directionFilter === "income" ? "Receitas" : "Contas",
            onRemove: () => setDirectionFilter("all"),
          },
          accountFilter !== "all" && {
            key: "verba",
            label: accountById.get(accountFilter)?.name ?? "Verba",
            onRemove: () => setAccountFilter("all"),
          },
        ]}
      />

      {isLoading ? (
        <Spin />
      ) : recurrences.length === 0 ? (
        <Empty description="Nenhuma conta recorrente ainda" />
      ) : shown.length === 0 ? (
        <Empty description="Nenhuma conta recorrente com esses filtros">
          <Button onClick={clearFilters}>Limpar filtros</Button>
        </Empty>
      ) : (
        <Space orientation="vertical" size={20} style={{ width: "100%" }}>
          <RecurringSection
            title="Em vigor"
            hint="Já começaram: lançadas todo mês no dia delas."
            items={current}
            empty="Nenhuma conta recorrente em vigor neste mês."
            renderRow={renderRow}
          />
          {aheadByMonth.length > 0 && (
            <div>
              <div className="recurring-section__head">
                <div>
                  <div className="recurring-section__title">Começam no futuro</div>
                  <div className="muted" style={{ fontSize: 12 }}>
                    Ainda não pagas — só entram nas contas do Futuro, a partir do mês delas.
                  </div>
                </div>
              </div>
              <Space orientation="vertical" size={14} style={{ width: "100%" }}>
                {aheadByMonth.map((g) => (
                  <RecurringSection
                    key={g.month}
                    title={`A partir de ${formatMonth(g.month)}`}
                    items={g.items}
                    renderRow={renderRow}
                    small
                  />
                ))}
              </Space>
            </div>
          )}
          {ended.length > 0 && (
            <RecurringSection title="Encerradas" items={ended} renderRow={renderRow} />
          )}
        </Space>
      )}

      <Modal
        title={editing === "new" ? "Nova recorrência" : "Editar recorrência"}
        open={editing !== null}
        onCancel={() => setEditing(null)}
        onOk={() => form.submit()}
        confirmLoading={saveMutation.isPending}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(values) => saveMutation.mutate(values)}
          onValuesChange={(changed) => {
            if ("category_id" in changed && !("subcategory_id" in changed))
              form.setFieldValue("subcategory_id", undefined);
            if ("day_of_month" in changed && editing === "new" && changed.day_of_month) {
              form.setFieldValue("start_month", defaultStart(changed.day_of_month));
            }
          }}
        >
          <Form.Item name="direction">
            <Segmented<TransactionDirection>
              block
              options={[
                { label: "Conta (gasto)", value: "expense" },
                { label: "Receita", value: "income" },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="description"
            label="Descrição"
            rules={[{ required: true, whitespace: true }]}
          >
            <Input placeholder="Ex: Aluguel, Netflix" />
          </Form.Item>
          <Space size={12} align="start">
            <Form.Item name="amount" label="Valor" rules={[{ required: true }]}>
              <InputNumber<number>
                min={0.01}
                step={10}
                precision={2}
                prefix="R$"
                decimalSeparator=","
                style={{ width: 160 }}
              />
            </Form.Item>
            <Form.Item name="interval_months" label="Repete">
              <Segmented
                options={[
                  { label: "Todo mês", value: 1 },
                  { label: "Todo ano", value: 12 },
                ]}
              />
            </Form.Item>
            <Form.Item
              name="day_of_month"
              label="Dia do mês"
              rules={[{ required: true }]}
              tooltip="Dia 31 cai no último dia dos meses mais curtos."
            >
              <InputNumber min={1} max={31} style={{ width: 100 }} />
            </Form.Item>
          </Space>
          <Form.Item name="account_id" label="Verba" rules={[{ required: true }]}>
            <Select
              disabled={editing !== "new"}
              options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            />
          </Form.Item>
          <Space size={12} align="start" style={{ width: "100%" }}>
            <Form.Item name="category_id" label="Categoria">
              <Select
                allowClear
                placeholder="Nenhuma"
                style={{ width: 200 }}
                options={categories.map((c) => ({ value: c.id, label: c.name }))}
              />
            </Form.Item>
            <Form.Item name="subcategory_id" label="Subcategoria">
              <Select
                allowClear
                disabled={!categoryId}
                placeholder="Nenhuma"
                style={{ width: 200 }}
                options={subcategories
                  .filter((s) => s.category_id === categoryId)
                  .map((s) => ({ value: s.id, label: s.name }))}
              />
            </Form.Item>
          </Space>
          <Space size={12} align="start">
            <Form.Item
              name="start_month"
              label={yearly ? "Próxima renovação (mês)" : "Primeiro mês"}
              rules={[{ required: true }]}
            >
              <DatePicker picker="month" format="MMM/YYYY" allowClear={false} />
            </Form.Item>
            <Form.Item name="end_month" label="Último mês (opcional)">
              <DatePicker picker="month" format="MMM/YYYY" placeholder="Sem fim" />
            </Form.Item>
          </Space>
          {launchesNow && (
            <Alert
              type="info"
              showIcon
              message="O dia do primeiro mês já chegou: essa ocorrência (e as de meses anteriores) é lançada ao salvar."
            />
          )}
          {editing !== "new" && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Mudanças valem para as próximas ocorrências; as já lançadas continuam como estão
              (edite-as em Transações).
            </Typography.Text>
          )}
        </Form>
      </Modal>
    </div>
  );
}

/** One group of recurring bills: a title with what it adds up to per month, then its rows. */
function RecurringSection({
  title,
  hint,
  items,
  empty,
  renderRow,
  small,
}: {
  title: string;
  hint?: string;
  items: Recurrence[];
  empty?: string;
  renderRow: (r: Recurrence) => React.ReactNode;
  small?: boolean;
}) {
  const bills = items
    .filter((r) => r.direction === "expense")
    .reduce((t, r) => t + monthlyShare(r), 0);
  const income = items
    .filter((r) => r.direction === "income")
    .reduce((t, r) => t + monthlyShare(r), 0);
  return (
    <div>
      <div className="recurring-section__head">
        <div>
          <div className={small ? "recurring-section__subtitle" : "recurring-section__title"}>
            {title}
          </div>
          {hint && (
            <div className="muted" style={{ fontSize: 12 }}>
              {hint}
            </div>
          )}
        </div>
        {items.length > 0 && (
          <div className="num" style={{ fontSize: 13 }}>
            {bills > 0 && <b>{formatMoney(bills)}</b>}
            {bills > 0 && <span className="muted">/mês</span>}
            {income > 0 && (
              <span style={{ color: "#16a34a", marginLeft: 8 }}>+{formatMoney(income)}/mês</span>
            )}
          </div>
        )}
      </div>
      {items.length === 0 ? (
        <div className="muted" style={{ fontSize: 13 }}>
          {empty}
        </div>
      ) : (
        <Space orientation="vertical" size={8} style={{ width: "100%" }}>
          {items.map(renderRow)}
        </Space>
      )}
    </div>
  );
}
