import { useCallback, useMemo, useState } from "react";
import { ActiveFilters } from "../components/ActiveFilters";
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
  Space,
  Spin,
  Typography,
  message,
} from "antd";
import { Select } from "../components/Select";
import { CloseOutlined, DownloadOutlined, SearchOutlined } from "@ant-design/icons";
import { useUrlList, useUrlNumber, useUrlState } from "../hooks/useUrlState";
import { downloadCsv } from "../utils/csv";
import { capitalize, matchesSearch } from "../utils/text";
import { undoMessage } from "../utils/undo";
import dayjs from "dayjs";
import { useLocation } from "react-router-dom";
import { SEARCH_ID, type TransactionsLink } from "../utils/links";
import { transactionsApi } from "../api/transactions";
import { transfersApi } from "../api/transfers";
import { goalsApi } from "../api/goals";
import { limitsApi } from "../api/limits";
import { tripsApi } from "../api/trips";
import { categoriesApi } from "../api/categories";
import { subcategoriesApi } from "../api/subcategories";
import { useAccounts } from "../context/AccountContext";
import { BulkEditModal } from "../components/BulkEditModal";
import { TransactionRow } from "../components/TransactionRow";
import { TransactionEditor } from "../components/TransactionEditor";
import { formatMoney, Money } from "../components/Money";
import { type Period, formatPeriodLabel, getPeriodRange } from "../components/PeriodSelector";
import type { Transaction, TransactionDirection } from "../api/types";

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

/** `limit:<id>`, `trip:<id>` or `goal:<id>`: what a transaction is marked with. */
function matchesTag(transaction: Transaction, token: string): boolean {
  const [kind, id] = token.split(":");
  if (kind === "limit") return transaction.limit_id === id;
  if (kind === "trip") return transaction.trip_id === id;
  return transaction.goal_id === id;
}

/** How a value reads in the lists it was chosen from. */
const optionLabel = (
  groups: { options: { value: string; label: string }[] }[],
  value: string,
): string | undefined =>
  groups.flatMap((group) => group.options).find((option) => option.value === value)?.label;

const isUncategorized = (t: Transaction) => !t.category_id && !t.transfer_id;

/** A search that finds up to this many offers to look in every period. */
const FEW = 5;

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
 * as a row you can click to edit (an installment opens its whole purchase). Only grouped when sorting by date; an
 * amount-based sort renders a flat list since day grouping wouldn't
 * reflect the sort order.
 */
export function TransactionsPage({ period }: { period: Period }) {
  const { accounts, allAccounts } = useAccounts();

  const [search, setSearch] = useUrlState<string>("busca", "");
  // Coming from a link: its filters, on top of the period it set.
  const link = useLocation().state as TransactionsLink | null;
  const [accountIds, setAccountIds] = useUrlList("verbas", link?.accountId ? [link.accountId] : []);
  const [categoryFilters, setCategoryFilters] = useUrlList(
    "categorias",
    link?.category ? [link.category] : [],
  );
  const [tagFilters, setTagFilters] = useUrlList("etiquetas");
  const [direction, setDirection] = useUrlState<"all" | TransactionDirection>("tipo", "all");
  const [minAmount, setMinAmount] = useUrlNumber("min");
  const [maxAmount, setMaxAmount] = useUrlNumber("max");
  const [sortBy, setSortBy] = useUrlState<SortOption>("ordem", "date_desc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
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

  // "Buscar em todo o período": for this search, until it is emptied or the period changes.
  const [wideFor, setWideFor] = useState<string | null>(null);
  const wide = wideFor === `${dateFrom} ${dateTo}` && search.trim() !== "";

  const transactionsQuery = useQuery({
    queryKey: wide ? ["transactions", "all"] : ["transactions", dateFrom, dateTo],
    queryFn: () => transactionsApi.list(wide ? {} : { date_from: dateFrom, date_to: dateTo }),
    enabled: accounts.length > 0,
  });

  const categoriesQuery = useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list });
  const subcategoriesQuery = useQuery({
    queryKey: ["subcategories"],
    queryFn: () => subcategoriesApi.list(),
  });

  const restoreMutation = useMutation({
    // The same rows: the API takes back their ids and when each was saved.
    mutationFn: (rows: Transaction[]) =>
      Promise.all(
        rows.map(
          ({
            installment_purchase_id: _p,
            installment_number: _n,
            transfer_id: _t,
            ...transaction
          }) => transactionsApi.create(transaction),
        ),
      ),
  });
  const removeMutation = useMutation({
    // Each on its own: one that fails doesn't hide what happened to the others.
    mutationFn: async (rows: Transaction[]) => {
      const results = await Promise.allSettled(rows.map((t) => transactionsApi.remove(t.id)));
      return rows.filter((_, i) => results[i].status === "fulfilled");
    },
    onSuccess: (gone, rows) => {
      if (gone.length > 0)
        undoMessage(gone.length === 1 ? "Excluída" : `${gone.length} excluídas`, () =>
          restoreMutation.mutate(gone),
        );
      if (gone.length < rows.length)
        message.error(
          rows.length === 1
            ? "Não foi possível excluir."
            : `Não foi possível excluir ${rows.length - gone.length} de ${rows.length}.`,
        );
    },
  });
  const removeOne = useCallback(
    (transaction: Transaction) => removeMutation.mutate([transaction]),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mutate keeps its identity, the mutation doesn't
    [removeMutation.mutate],
  );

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
  const tagFilterOptions = useMemo(
    () =>
      [
        { label: "Limites", kind: "limit", items: limits },
        { label: "Viagens", kind: "trip", items: trips },
        { label: "Metas", kind: "goal", items: goals },
      ]
        .filter((group) => group.items.length > 0)
        .map((group) => ({
          label: group.label,
          options: group.items.map((x) => ({ value: `${group.kind}:${x.id}`, label: x.name })),
        })),
    [limits, trips, goals],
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
    if (search.trim()) {
      items = items.filter((t) =>
        matchesSearch(
          [
            t.note,
            categoryById.get(t.category_id ?? "")?.name,
            subcategoryById.get(t.subcategory_id ?? "")?.name,
            accountById.get(t.account_id)?.name,
          ].join(" "),
          search.trim(),
        ),
      );
    }
    if (accountIds.length > 0) items = items.filter((t) => accountIds.includes(t.account_id));
    if (categoryFilters.length > 0) {
      items = items.filter((t) =>
        categoryFilters.some((token) => matchesCategoryFilter(t, token, sentToWallet)),
      );
    }
    if (tagFilters.length > 0)
      items = items.filter((t) => tagFilters.some((token) => matchesTag(t, token)));
    // A refund goes with the spending it takes from.
    if (direction !== "all")
      items = items.filter((t) => (t.refund ? "expense" : t.direction) === direction);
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
    tagFilters,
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
  const selectedRows = filteredTransactions.filter((t) => selectedHere.includes(t.id));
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
    tagFilters.length > 0 ||
    direction !== "all" ||
    minAmount != null ||
    maxAmount != null;

  function resetFilters() {
    setSearch("");
    setAccountIds([]);
    setCategoryFilters([]);
    setTagFilters([]);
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
      onOpen={setEditing}
      onRemove={removeOne}
    />
  );

  /** What is on screen, one line per transaction: spending is negative. */
  const exportCsv = () =>
    downloadCsv(
      wide ? "transacoes.csv" : `transacoes-${dateFrom}-a-${dateTo}.csv`,
      [
        "Data",
        "Tipo",
        "Nota",
        "Categoria",
        "Subcategoria",
        "Verba ou carteira",
        "Valor",
        "Moeda",
        "Parcela",
        "Limite",
        "Viagem",
        "Meta",
      ],
      filteredTransactions.map((t) => [
        dayjs(t.date).format("DD/MM/YYYY"),
        t.transfer_id
          ? "Transferência"
          : t.refund
            ? "Estorno"
            : t.direction === "income"
              ? "Receita"
              : "Gasto",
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
        <Empty description="Crie uma verba para começar" />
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
        <Input
          prefix={<SearchOutlined />}
          id={SEARCH_ID}
          autoFocus={link?.search}
          placeholder="Buscar"
          aria-label="Buscar transação"
          allowClear
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 180 }}
        />
        <Select
          mode="multiple"
          allowClear
          placeholder="Verbas e carteiras"
          aria-label="Verbas e carteiras"
          style={{ minWidth: 160 }}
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
          style={{ minWidth: 160 }}
          maxTagCount="responsive"
          optionFilterProp="label"
          value={categoryFilters}
          onChange={setCategoryFilters}
          options={categoryFilterOptions}
        />
        {tagFilterOptions.length > 0 && (
          <Select
            mode="multiple"
            allowClear
            placeholder="Limite, viagem ou meta"
            aria-label="Limite, viagem ou meta"
            style={{ minWidth: 190 }}
            maxTagCount="responsive"
            optionFilterProp="label"
            value={tagFilters}
            onChange={setTagFilters}
            options={tagFilterOptions}
          />
        )}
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
          style={{ width: 130 }}
        />
        <InputNumber
          placeholder="Valor máx."
          addonBefore="R$"
          min={0}
          value={maxAmount}
          onChange={setMaxAmount}
          style={{ width: 130 }}
        />
        <Select
          aria-label="Ordenar por"
          value={sortBy}
          onChange={setSortBy}
          style={{ width: 190 }}
          options={SORT_OPTIONS}
        />
      </Space>

      <ActiveFilters
        onClear={resetFilters}
        filters={[
          search !== "" && { key: "busca", label: `“${search}”`, onRemove: () => setSearch("") },
          ...accountIds.map((id) => ({
            key: id,
            label: accountById.get(id)?.name ?? "Verba",
            onRemove: () => setAccountIds(accountIds.filter((x) => x !== id)),
          })),
          ...categoryFilters.map((token) => ({
            key: token,
            label: optionLabel(categoryFilterOptions, token) ?? "Categoria",
            onRemove: () => setCategoryFilters(categoryFilters.filter((x) => x !== token)),
          })),
          ...tagFilters.map((token) => ({
            key: token,
            label: optionLabel(tagFilterOptions, token) ?? "Limite, viagem ou meta",
            onRemove: () => setTagFilters(tagFilters.filter((x) => x !== token)),
          })),
          direction !== "all" && {
            key: "tipo",
            label: direction === "income" ? "Receitas" : "Gastos",
            onRemove: () => setDirection("all"),
          },
          minAmount != null && {
            key: "min",
            label: `A partir de ${formatMoney(minAmount)}`,
            onRemove: () => setMinAmount(null),
          },
          maxAmount != null && {
            key: "max",
            label: `Até ${formatMoney(maxAmount)}`,
            onRemove: () => setMaxAmount(null),
          },
        ]}
      />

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
              okText="Excluir"
              onConfirm={() => {
                removeMutation.mutate(selectedRows);
                setSelectedIds(new Set());
              }}
            >
              <Button danger loading={removeMutation.isPending}>
                Excluir selecionadas ({selectedHere.length})
              </Button>
            </Popconfirm>
          )}
          <Typography.Text strong>
            Total: <Money value={totalNet} colorize />
          </Typography.Text>
        </Space>
      </Row>

      {search.trim() !== "" &&
        !transactionsQuery.isLoading &&
        (wide || filteredTransactions.length <= FEW) && (
          <div className="search-scope">
            {wide
              ? "Buscando em todo o período."
              : `Só em ${formatPeriodLabel(period).toLowerCase()}.`}
            <Button
              type="link"
              size="small"
              onClick={() => setWideFor(wide ? null : `${dateFrom} ${dateTo}`)}
            >
              {wide
                ? `Voltar para ${formatPeriodLabel(period).toLowerCase()}`
                : "Buscar em todo o período"}
            </Button>
          </div>
        )}

      {transactionsQuery.isLoading ? (
        <Spin />
      ) : filteredTransactions.length === 0 ? (
        <Empty
          description={
            wide
              ? "Nada encontrado em nenhum período"
              : `Nada em ${formatPeriodLabel(period).toLowerCase()}${hasActiveFilters ? " com esses filtros" : ""}`
          }
        />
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
        transactions={selectedRows}
        onClose={() => setBulkOpen(false)}
        onDone={() => {
          setBulkOpen(false);
          setSelectedIds(new Set());
        }}
      />
      <TransactionEditor transaction={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
