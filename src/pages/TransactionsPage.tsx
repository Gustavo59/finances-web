import { useCallback, useMemo, useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { useMutation, useQuery } from "@tanstack/react-query";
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
  Typography,
  message,
} from "antd";
import { CloseOutlined, DownloadOutlined } from "@ant-design/icons";
import { downloadCsv } from "../utils/csv";
import { capitalize } from "../utils/text";
import dayjs from "dayjs";
import { useLocation } from "react-router-dom";
import type { TransactionsLink } from "../utils/links";
import { transactionsApi } from "../api/transactions";
import { transfersApi } from "../api/transfers";
import { goalsApi } from "../api/goals";
import { limitsApi } from "../api/limits";
import { tripsApi } from "../api/trips";
import { categoriesApi } from "../api/categories";
import { subcategoriesApi } from "../api/subcategories";
import { useAccounts } from "../context/AccountContext";
import { AddTransactionModal } from "../components/AddTransactionModal";
import { BulkEditModal } from "../components/BulkEditModal";
import { TransactionRow } from "../components/TransactionRow";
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
 * `none` is what still has no category (a transfer never does, so it isn't
 * missing one) and `wallets` the money sent from a verba to a wallet, the
 * two extra rows of "Gastos por categoria".
 */
function matchesCategoryFilter(
  transaction: Transaction,
  token: string,
  sentToWallet: (transaction: Transaction) => boolean,
): boolean {
  if (token === "none") return isUncategorized(transaction);
  if (token === "wallets") return sentToWallet(transaction);
  const [kind, id] = token.split(":");
  if (kind === "cat") return transaction.category_id === id;
  if (kind === "sub") return transaction.subcategory_id === id;
  return false;
}

const isUncategorized = (t: Transaction) => !t.category_id && !t.transfer_id;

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

/** Transactions grouped by date, mirroring Wallet's Records page: a
 * sticky-ish day header with that day's net total, then each transaction
 * as a row you can click to edit (installment transactions excluded —
 * same rule as delete). Only grouped when sorting by date; an
 * amount-based sort renders a flat list since day grouping wouldn't
 * reflect the sort order.
 */
export function TransactionsPage({ period }: { period: Period }) {
  const { accounts, allAccounts } = useAccounts();

  const [search, setSearch] = useState("");
  // Coming from a link: its filters, on top of the period it set.
  const link = useLocation().state as TransactionsLink | null;
  const [accountIds, setAccountIds] = useState<string[]>(link?.accountId ? [link.accountId] : []);
  const [categoryFilters, setCategoryFilters] = useState<string[]>(
    link?.category ? [link.category] : [],
  );
  const [direction, setDirection] = useState<"all" | TransactionDirection>("all");
  const [minAmount, setMinAmount] = useState<number | null>(null);
  const [maxAmount, setMaxAmount] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>("date_desc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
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
    // Each on its own: one that fails doesn't hide what happened to the others.
    mutationFn: async (ids: string[]) => {
      const results = await Promise.allSettled(ids.map((id) => transactionsApi.remove(id)));
      const failed = results.filter((r) => r.status === "rejected").length;
      if (failed > 0) throw new Error(`${failed} de ${ids.length}`);
    },
    onSuccess: () => {
      setSelectedIds(new Set());
    },
    onError: () => {
      setSelectedIds(new Set());
      message.error("Não foi possível excluir uma ou mais transações selecionadas.");
    },
  });

  const removeMutation = useMutation({
    mutationFn: transactionsApi.remove,
    onError: () => {
      message.error(
        "Não foi possível excluir — esta transação pode pertencer a uma compra parcelada.",
      );
    },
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
    () => [
      {
        label: "Sem categoria",
        options: [
          { value: "none", label: "Sem categoria" },
          { value: "wallets", label: "Enviado para carteiras" },
        ],
      },
      ...(categoriesQuery.data ?? []).map((category) => ({
        label: category.name,
        options: [
          { value: `cat:${category.id}`, label: category.name },
          ...(subcategoriesQuery.data ?? [])
            .filter((s) => s.category_id === category.id)
            .map((s) => ({ value: `sub:${s.id}`, label: s.name })),
        ],
      })),
    ],
    [categoriesQuery.data, subcategoriesQuery.data],
  );
  /** Money that left a verba for a wallet: spending, as far as the verbas go. */
  const sentToWallet = useCallback(
    (t: Transaction) => {
      const transfer = t.transfer_id ? transferById.get(t.transfer_id) : undefined;
      const isWallet = (id?: string) => accountById.get(id ?? "")?.kind === "wallet";
      return (
        t.direction === "expense" &&
        transfer !== undefined &&
        !isWallet(transfer.from_account_id) &&
        isWallet(transfer.to_account_id)
      );
    },
    [transferById, accountById],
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
      items = items.filter((t) =>
        categoryFilters.some((token) => matchesCategoryFilter(t, token, sentToWallet)),
      );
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
    sentToWallet,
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
  // Only what is on screen: a selection made before changing the period or a filter doesn't count.
  const selectedHere = selectableIds.filter((id) => selectedIds.has(id));
  const uncategorized = (transactionsQuery.data ?? []).filter(isUncategorized).length;
  const onlyUncategorized = categoryFilters.length === 1 && categoryFilters[0] === "none";
  const allSelected = selectableIds.length > 0 && selectableIds.every((id) => selectedIds.has(id));

  function toggleSelectAll() {
    setSelectedIds(allSelected ? new Set() : new Set(selectableIds));
  }

  const toggleOne = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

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

  const lookup = useMemo(
    () => ({
      accountById,
      categoryById,
      subcategoryById,
      transferById,
      goalById,
      limitById,
      tripById,
    }),
    [accountById, categoryById, subcategoryById, transferById, goalById, limitById, tripById],
  );
  const renderRow = (transaction: Transaction) => (
    <TransactionRow
      key={transaction.id}
      transaction={transaction}
      lookup={lookup}
      selected={selectedIds.has(transaction.id)}
      onToggle={toggleOne}
      onEdit={setEditingTransaction}
      onEditTransfer={setEditingTransfer}
      onRemove={removeMutation.mutate}
    />
  );

  /** What is on screen, one line per transaction: spending is negative. */
  const exportCsv = () =>
    downloadCsv(
      `transacoes-${dateFrom}-a-${dateTo}.csv`,
      [
        "Data",
        "Tipo",
        "Nota",
        "Categoria",
        "Subcategoria",
        "Conta",
        "Valor",
        "Moeda",
        "Parcela",
        "Limite",
        "Viagem",
        "Meta",
      ],
      filteredTransactions.map((t) => [
        dayjs(t.date).format("DD/MM/YYYY"),
        t.transfer_id ? "Transferência" : t.direction === "income" ? "Receita" : "Gasto",
        t.note ?? "",
        categoryById.get(t.category_id ?? "")?.name ?? "",
        subcategoryById.get(t.subcategory_id ?? "")?.name ?? "",
        accountById.get(t.account_id)?.name ?? "",
        `${t.direction === "expense" ? "-" : ""}${t.amount.replace(".", ",")}`,
        t.currency,
        t.installment_number ? String(t.installment_number) : "",
        limitById.get(t.limit_id ?? "")?.name ?? "",
        tripById.get(t.trip_id ?? "")?.name ?? "",
        goalById.get(t.goal_id ?? "")?.name ?? "",
      ]),
    );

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
        actions={
          <Button
            icon={<DownloadOutlined />}
            onClick={exportCsv}
            disabled={filteredTransactions.length === 0}
            title="Baixa a lista abaixo, com os filtros que estiverem ligados"
          >
            Exportar CSV
          </Button>
        }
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
          aria-label="Contas"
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
          aria-label="Categorias"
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
        <Select
          aria-label="Ordenar por"
          value={sortBy}
          onChange={setSortBy}
          style={{ width: 200 }}
          options={SORT_OPTIONS}
        />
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
          {(uncategorized > 0 || onlyUncategorized) && (
            <Button
              size="small"
              type={onlyUncategorized ? "default" : "text"}
              aria-pressed={onlyUncategorized}
              icon={onlyUncategorized ? <CloseOutlined /> : undefined}
              iconPlacement="end"
              onClick={() => setCategoryFilters(onlyUncategorized ? [] : ["none"])}
            >
              Sem categoria ({uncategorized})
            </Button>
          )}
        </Space>
        <Space size="middle">
          {selectedHere.length > 0 && (
            <Button onClick={() => setBulkOpen(true)}>
              Editar selecionadas ({selectedHere.length})
            </Button>
          )}
          {selectedHere.length > 0 && (
            <Popconfirm
              title={`Excluir ${selectedHere.length} transação(ões)?`}
              onConfirm={() => bulkRemoveMutation.mutate(selectedHere)}
            >
              <Button danger loading={bulkRemoveMutation.isPending}>
                Excluir selecionadas ({selectedHere.length})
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

      <BulkEditModal
        open={bulkOpen}
        transactions={filteredTransactions.filter((t) => selectedHere.includes(t.id))}
        onClose={() => setBulkOpen(false)}
        onDone={() => {
          setBulkOpen(false);
          setSelectedIds(new Set());
        }}
      />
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
