import { useMemo, useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Button,
  Checkbox,
  Empty,
  Input,
  InputNumber,
  Popconfirm,
  Row,
  Segmented,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from "antd";
import { DeleteOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { transactionsApi } from "../api/transactions";
import { transfersApi } from "../api/transfers";
import { goalsApi } from "../api/goals";
import { limitsApi } from "../api/limits";
import { tripsApi } from "../api/trips";
import { formatCurrency } from "../utils/currency";
import { categoriesApi } from "../api/categories";
import { subcategoriesApi } from "../api/subcategories";
import { useAccounts } from "../context/AccountContext";
import { AddTransactionModal } from "../components/AddTransactionModal";
import { TransferModal } from "../components/TransferModal";
import { Money } from "../components/Money";
import { type Period, getPeriodRange } from "../components/PeriodSelector";
import type { Transaction, TransactionDirection, Transfer } from "../api/types";

/** A category filter option is either "the whole category" (`cat:<id>`) or
 * one specific subcategory (`sub:<id>`). Since a transaction's category_id
 * is always kept in sync with its subcategory's parent (see the API's
 * resolve_category_id), matching on `cat:` already covers every
 * transaction under that category — bare or drilled into any of its
 * subcategories — with no need to also select each child individually.
 */
function matchesCategoryFilter(transaction: Transaction, token: string): boolean {
  const [kind, id] = token.split(":");
  if (kind === "cat") return transaction.category_id === id;
  if (kind === "sub") return transaction.subcategory_id === id;
  return false;
}

type SortOption = "date_desc" | "date_asc" | "amount_desc" | "amount_asc";

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "date_desc", label: "Mais recentes primeiro" },
  { value: "date_asc", label: "Mais antigos primeiro" },
  { value: "amount_desc", label: "Maior valor primeiro" },
  { value: "amount_asc", label: "Menor valor primeiro" },
];

function signedAmount(transaction: Transaction): number {
  // Totals are in reais: a wallet's rows in another currency stay out of them.
  if (transaction.currency && transaction.currency !== "BRL") return 0;
  const amount = Number(transaction.amount);
  return transaction.direction === "expense" ? -amount : amount;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Transactions grouped by date, mirroring Wallet's Records page: a
 * sticky-ish day header with that day's net total, then each transaction
 * as a row you can click to edit (installment transactions excluded —
 * same rule as delete). Only grouped when sorting by date; an
 * amount-based sort renders a flat list since day grouping wouldn't
 * reflect the sort order.
 */
export function TransactionsPage({ period }: { period: Period }) {
  const { accounts, allAccounts } = useAccounts();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [accountIds, setAccountIds] = useState<string[]>([]);
  const [categoryFilters, setCategoryFilters] = useState<string[]>([]);
  const [direction, setDirection] = useState<"all" | TransactionDirection>("all");
  const [minAmount, setMinAmount] = useState<number | null>(null);
  const [maxAmount, setMaxAmount] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>("date_desc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [editingTransfer, setEditingTransfer] = useState<Transfer | null>(null);
  const { data: transfers = [] } = useQuery({
    queryKey: ["transfers"],
    queryFn: transfersApi.list,
  });
  const { data: goals = [] } = useQuery({ queryKey: ["goals"], queryFn: goalsApi.list });
  const goalById = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);
  const { data: trips = [] } = useQuery({ queryKey: ["trips"], queryFn: tripsApi.list });
  const { data: limits = [] } = useQuery({ queryKey: ["limits"], queryFn: limitsApi.list });
  const tripById = useMemo(() => new Map(trips.map((t) => [t.id, t])), [trips]);
  const limitById = useMemo(() => new Map(limits.map((l) => [l.id, l])), [limits]);
  const transferById = useMemo(() => new Map(transfers.map((t) => [t.id, t])), [transfers]);

  const { from, to } = getPeriodRange(period);
  const dateFrom = from.format("YYYY-MM-DD");
  const dateTo = to.format("YYYY-MM-DD");

  const transactionsQuery = useQuery({
    queryKey: ["transactions", dateFrom, dateTo],
    queryFn: () => transactionsApi.list({ date_from: dateFrom, date_to: dateTo }),
    enabled: accounts.length > 0,
  });

  const categoriesQuery = useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list });
  const subcategoriesQuery = useQuery({
    queryKey: ["subcategories"],
    queryFn: () => subcategoriesApi.list(),
  });

  const bulkRemoveMutation = useMutation({
    mutationFn: (ids: string[]) => Promise.all(ids.map((id) => transactionsApi.remove(id))),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setSelectedIds(new Set());
    },
    onError: () => message.error("Não foi possível excluir uma ou mais transações selecionadas."),
  });

  const removeMutation = useMutation({
    mutationFn: transactionsApi.remove,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: () =>
      message.error(
        "Não foi possível excluir — esta transação pode pertencer a uma compra parcelada.",
      ),
  });

  const accountById = useMemo(() => new Map(allAccounts.map((a) => [a.id, a])), [allAccounts]);
  const categoryById = useMemo(
    () => new Map(categoriesQuery.data?.map((c) => [c.id, c])),
    [categoriesQuery.data],
  );
  const subcategoryById = useMemo(
    () => new Map(subcategoriesQuery.data?.map((s) => [s.id, s])),
    [subcategoriesQuery.data],
  );
  const categoryFilterOptions = useMemo(
    () =>
      (categoriesQuery.data ?? []).map((category) => ({
        label: category.name,
        options: [
          { value: `cat:${category.id}`, label: category.name },
          ...(subcategoriesQuery.data ?? [])
            .filter((s) => s.category_id === category.id)
            .map((s) => ({ value: `sub:${s.id}`, label: s.name })),
        ],
      })),
    [categoriesQuery.data, subcategoriesQuery.data],
  );

  const filteredTransactions = useMemo(() => {
    let items = transactionsQuery.data ?? [];
    const query = search.trim().toLowerCase();
    if (query) {
      items = items.filter((t) => {
        const category = t.category_id ? categoryById.get(t.category_id) : null;
        const subcategory = t.subcategory_id ? subcategoryById.get(t.subcategory_id) : null;
        const account = accountById.get(t.account_id);
        return (
          t.note?.toLowerCase().includes(query) ||
          category?.name.toLowerCase().includes(query) ||
          subcategory?.name.toLowerCase().includes(query) ||
          account?.name.toLowerCase().includes(query)
        );
      });
    }
    if (accountIds.length > 0) items = items.filter((t) => accountIds.includes(t.account_id));
    if (categoryFilters.length > 0) {
      items = items.filter((t) => categoryFilters.some((token) => matchesCategoryFilter(t, token)));
    }
    if (direction !== "all") items = items.filter((t) => t.direction === direction);
    if (minAmount != null) items = items.filter((t) => Number(t.amount) >= minAmount);
    if (maxAmount != null) items = items.filter((t) => Number(t.amount) <= maxAmount);

    return [...items].sort((a, b) => {
      switch (sortBy) {
        // Same day: by when each was saved.
        case "date_asc":
          return (
            a.date.localeCompare(b.date) || (a.created_at ?? "").localeCompare(b.created_at ?? "")
          );
        case "date_desc":
          return (
            b.date.localeCompare(a.date) || (b.created_at ?? "").localeCompare(a.created_at ?? "")
          );
        case "amount_asc":
          return Number(a.amount) - Number(b.amount);
        case "amount_desc":
          return Number(b.amount) - Number(a.amount);
      }
    });
  }, [
    transactionsQuery.data,
    search,
    accountById,
    categoryById,
    subcategoryById,
    accountIds,
    categoryFilters,
    direction,
    minAmount,
    maxAmount,
    sortBy,
  ]);

  const groupedByDay = useMemo(() => {
    if (!sortBy.startsWith("date")) return null;
    const groups = new Map<string, Transaction[]>();
    for (const transaction of filteredTransactions) {
      if (!groups.has(transaction.date)) groups.set(transaction.date, []);
      groups.get(transaction.date)!.push(transaction);
    }
    return Array.from(groups.entries());
  }, [filteredTransactions, sortBy]);

  const totalNet = filteredTransactions.reduce((sum, t) => sum + signedAmount(t), 0);
  const selectableIds = filteredTransactions
    .filter((t) => !t.installment_purchase_id && !t.transfer_id)
    .map((t) => t.id);
  const allSelected = selectableIds.length > 0 && selectableIds.every((id) => selectedIds.has(id));

  function toggleSelectAll() {
    setSelectedIds(allSelected ? new Set() : new Set(selectableIds));
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const hasActiveFilters =
    search !== "" ||
    accountIds.length > 0 ||
    categoryFilters.length > 0 ||
    direction !== "all" ||
    minAmount != null ||
    maxAmount != null;

  function resetFilters() {
    setSearch("");
    setAccountIds([]);
    setCategoryFilters([]);
    setDirection("all");
    setMinAmount(null);
    setMaxAmount(null);
  }

  function renderRow(transaction: Transaction) {
    const category = transaction.category_id
      ? categoryById.get(transaction.category_id)
      : undefined;
    const subcategory = transaction.subcategory_id
      ? subcategoryById.get(transaction.subcategory_id)
      : undefined;
    const categoryLabel = subcategory
      ? category
        ? `${category.name} › ${subcategory.name}`
        : subcategory.name
      : category?.name;
    const account = accountById.get(transaction.account_id);
    const transfer = transaction.transfer_id
      ? transferById.get(transaction.transfer_id)
      : undefined;
    const editable = !transaction.installment_purchase_id && !transaction.transfer_id;
    const otherAccount = transfer
      ? accountById.get(
          transaction.direction === "expense" ? transfer.to_account_id : transfer.from_account_id,
        )
      : undefined;
    return (
      <div
        key={transaction.id}
        className="list-row"
        style={{ cursor: editable || transfer ? "pointer" : "default" }}
        onClick={() =>
          editable ? setEditingTransaction(transaction) : transfer && setEditingTransfer(transfer)
        }
      >
        <Checkbox
          checked={selectedIds.has(transaction.id)}
          disabled={!editable}
          onClick={(e) => e.stopPropagation()}
          onChange={() => toggleOne(transaction.id)}
        />
        <div className="icon-bubble" style={{ width: 36, height: 36 }}>
          {transaction.transfer_id ? "⇄" : (subcategory?.icon ?? category?.icon ?? "•")}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontWeight: 600,
              color: "#0f172a",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {transaction.note ||
              (transaction.transfer_id
                ? `Transferência ${transaction.direction === "expense" ? "para" : "de"} ${otherAccount?.name ?? "outra conta"}`
                : (categoryLabel ?? "Sem categoria"))}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 4,
              flexWrap: "wrap",
              marginTop: 2,
            }}
          >
            {account && (
              <Tag bordered={false}>
                <span className="dot" style={{ background: account.color, marginRight: 6 }} />
                {account.name}
              </Tag>
            )}
            {transaction.transfer_id ? (
              <Tag bordered={false}>
                {transaction.direction === "expense" ? "Transferência para " : "Transferência de "}
                {otherAccount?.name ?? "outra conta"}
              </Tag>
            ) : category && transaction.note ? (
              <Tag bordered={false}>{categoryLabel}</Tag>
            ) : null}
            {transaction.installment_number && (
              <Tag bordered={false}>{transaction.installment_number}ª parcela</Tag>
            )}
            {transaction.recurrence_id && <Tag bordered={false}>Recorrente</Tag>}
            {transaction.goal_id && (
              <Tag bordered={false}>🎯 {goalById.get(transaction.goal_id)?.name ?? "Meta"}</Tag>
            )}
            {transaction.limit_id && (
              <Tag bordered={false}>{limitById.get(transaction.limit_id)?.name ?? "Limite"}</Tag>
            )}
            {transaction.trip_id && (
              <Tag bordered={false}>✈ {tripById.get(transaction.trip_id)?.name ?? "Viagem"}</Tag>
            )}
          </div>
        </div>
        {transaction.currency && transaction.currency !== "BRL" ? (
          <span
            className="num"
            style={transaction.direction === "income" ? { color: "#16a34a" } : undefined}
          >
            {transaction.direction === "expense" ? "-" : "+"}
            {formatCurrency(transaction.amount, transaction.currency)}
          </span>
        ) : (
          <Money
            value={
              transaction.direction === "expense" ? `-${transaction.amount}` : transaction.amount
            }
            flow
          />
        )}
        {editable && (
          <Popconfirm
            title="Excluir transação?"
            onConfirm={(e) => {
              e?.stopPropagation();
              removeMutation.mutate(transaction.id);
            }}
          >
            <Button
              danger
              type="text"
              size="small"
              icon={<DeleteOutlined />}
              onClick={(e) => e.stopPropagation()}
            />
          </Popconfirm>
        )}
      </div>
    );
  }

  if (accounts.length === 0) {
    return (
      <div>
        <Typography.Title level={3}>Transações</Typography.Title>
        <Empty description="Crie uma conta para começar" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Transações"
        subtitle="Tudo o que entrou e saiu no período escolhido lá em cima."
      />

      <Space wrap className="filter-bar">
        <Input.Search
          placeholder="Buscar"
          allowClear
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 200 }}
        />
        <Select
          mode="multiple"
          allowClear
          placeholder="Contas"
          style={{ minWidth: 180 }}
          maxTagCount="responsive"
          optionFilterProp="label"
          value={accountIds}
          onChange={setAccountIds}
          options={allAccounts.map((a) => ({ value: a.id, label: a.name }))}
        />
        <Select
          mode="multiple"
          allowClear
          placeholder="Categorias"
          style={{ minWidth: 180 }}
          maxTagCount="responsive"
          optionFilterProp="label"
          value={categoryFilters}
          onChange={setCategoryFilters}
          options={categoryFilterOptions}
        />
        <Segmented<"all" | TransactionDirection>
          value={direction}
          onChange={setDirection}
          options={[
            { label: "Todos", value: "all" },
            { label: "Receitas", value: "income" },
            { label: "Gastos", value: "expense" },
          ]}
        />
        <InputNumber
          placeholder="Valor mín."
          addonBefore="R$"
          min={0}
          value={minAmount}
          onChange={setMinAmount}
          style={{ width: 140 }}
        />
        <InputNumber
          placeholder="Valor máx."
          addonBefore="R$"
          min={0}
          value={maxAmount}
          onChange={setMaxAmount}
          style={{ width: 140 }}
        />
        <Select value={sortBy} onChange={setSortBy} style={{ width: 200 }} options={SORT_OPTIONS} />
        <Button onClick={resetFilters} disabled={!hasActiveFilters}>
          Limpar filtros
        </Button>
      </Space>

      <Row justify="space-between" align="middle" style={{ marginBottom: 12 }}>
        <Space>
          <Checkbox
            checked={allSelected}
            indeterminate={selectedIds.size > 0 && !allSelected}
            disabled={selectableIds.length === 0}
            onChange={toggleSelectAll}
          >
            Selecionar tudo
          </Checkbox>
          <Typography.Text type="secondary">
            {filteredTransactions.length} transaç{filteredTransactions.length === 1 ? "ão" : "ões"}{" "}
            encontrada{filteredTransactions.length === 1 ? "" : "s"}
          </Typography.Text>
        </Space>
        <Space size="middle">
          {selectedIds.size > 0 && (
            <Popconfirm
              title={`Excluir ${selectedIds.size} transação(ões)?`}
              onConfirm={() => bulkRemoveMutation.mutate([...selectedIds])}
            >
              <Button danger loading={bulkRemoveMutation.isPending}>
                Excluir selecionadas ({selectedIds.size})
              </Button>
            </Popconfirm>
          )}
          <Typography.Text strong>
            Total: <Money value={totalNet} colorize />
          </Typography.Text>
        </Space>
      </Row>

      {transactionsQuery.isLoading ? (
        <Spin />
      ) : filteredTransactions.length === 0 ? (
        <Empty description="Nenhuma transação encontrada" />
      ) : groupedByDay ? (
        <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
          {groupedByDay.map(([date, transactions]) => (
            <div key={date}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  background: "#f5f5f5",
                  borderRadius: 6,
                  padding: "8px 12px",
                  marginBottom: 6,
                  fontWeight: 500,
                }}
              >
                <span>{capitalize(dayjs(date).format("DD [de] MMMM [de] YYYY"))}</span>
                <Money value={transactions.reduce((sum, t) => sum + signedAmount(t), 0)} colorize />
              </div>
              <Space orientation="vertical" size={4} style={{ width: "100%" }}>
                {transactions.map(renderRow)}
              </Space>
            </div>
          ))}
        </Space>
      ) : (
        <Space orientation="vertical" size={4} style={{ width: "100%" }}>
          {filteredTransactions.map(renderRow)}
        </Space>
      )}

      <AddTransactionModal
        open={!!editingTransaction}
        transaction={editingTransaction}
        onClose={() => setEditingTransaction(null)}
      />
      <TransferModal
        open={editingTransfer !== null}
        transfer={editingTransfer}
        onClose={() => setEditingTransfer(null)}
      />
    </div>
  );
}
