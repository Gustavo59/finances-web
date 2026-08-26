import { useMemo, useState } from "react";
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
import { recordsApi } from "../api/records";
import { categoriesApi } from "../api/categories";
import { subcategoriesApi } from "../api/subcategories";
import { useAccounts } from "../context/AccountContext";
import { AddRecordModal } from "../components/AddRecordModal";
import { Money } from "../components/Money";
import { PAYMENT_TYPE_LABELS } from "../utils/paymentTypes";
import { type Period, getPeriodRange } from "../components/PeriodSelector";
import type { LedgerRecord, RecordDirection } from "../api/types";

/** A category filter option is either "the whole category" (`cat:<id>`) or
 * one specific subcategory (`sub:<id>`). Since a record's category_id is
 * always kept in sync with its subcategory's parent (see the API's
 * resolve_category_id), matching on `cat:` already covers every record
 * under that category — bare or drilled into any of its subcategories —
 * with no need to also select each child individually.
 */
function matchesCategoryFilter(record: LedgerRecord, token: string): boolean {
  const [kind, id] = token.split(":");
  if (kind === "cat") return record.category_id === id;
  if (kind === "sub") return record.subcategory_id === id;
  return false;
}

type SortOption = "date_desc" | "date_asc" | "amount_desc" | "amount_asc";

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "date_desc", label: "Mais recentes primeiro" },
  { value: "date_asc", label: "Mais antigos primeiro" },
  { value: "amount_desc", label: "Maior valor primeiro" },
  { value: "amount_asc", label: "Menor valor primeiro" },
];

function signedAmount(record: LedgerRecord): number {
  const amount = Number(record.amount);
  return record.direction === "expense" ? -amount : amount;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Records grouped by date, mirroring Wallet's Records page: a sticky-ish
 * day header with that day's net total, then each record as a row you can
 * click to edit (installment records excluded — same rule as delete). Only
 * grouped when sorting by date; an amount-based sort renders a flat list
 * since day grouping wouldn't reflect the sort order.
 */
export function RecordsPage({ period }: { period: Period }) {
  const { accounts } = useAccounts();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [accountIds, setAccountIds] = useState<string[]>([]);
  const [categoryFilters, setCategoryFilters] = useState<string[]>([]);
  const [paymentTypes, setPaymentTypes] = useState<string[]>([]);
  const [direction, setDirection] = useState<"all" | RecordDirection>("all");
  const [minAmount, setMinAmount] = useState<number | null>(null);
  const [maxAmount, setMaxAmount] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>("date_desc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingRecord, setEditingRecord] = useState<LedgerRecord | null>(null);

  const { from, to } = getPeriodRange(period);
  const dateFrom = from.format("YYYY-MM-DD");
  const dateTo = to.format("YYYY-MM-DD");

  const recordsQuery = useQuery({
    queryKey: ["records", dateFrom, dateTo],
    queryFn: () => recordsApi.list({ date_from: dateFrom, date_to: dateTo }),
    enabled: accounts.length > 0,
  });

  const categoriesQuery = useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list });
  const subcategoriesQuery = useQuery({
    queryKey: ["subcategories"],
    queryFn: () => subcategoriesApi.list(),
  });

  const bulkRemoveMutation = useMutation({
    mutationFn: (ids: string[]) => Promise.all(ids.map((id) => recordsApi.remove(id))),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["records"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setSelectedIds(new Set());
    },
    onError: () => message.error("Não foi possível excluir um ou mais records selecionados."),
  });

  const removeMutation = useMutation({
    mutationFn: recordsApi.remove,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["records"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: () =>
      message.error(
        "Não foi possível excluir — este record pode pertencer a uma compra parcelada.",
      ),
  });

  const accountById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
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

  const filteredRecords = useMemo(() => {
    let items = recordsQuery.data ?? [];
    const query = search.trim().toLowerCase();
    if (query) {
      items = items.filter((r) => {
        const category = r.category_id ? categoryById.get(r.category_id) : null;
        const subcategory = r.subcategory_id ? subcategoryById.get(r.subcategory_id) : null;
        const account = accountById.get(r.account_id);
        return (
          r.note?.toLowerCase().includes(query) ||
          category?.name.toLowerCase().includes(query) ||
          subcategory?.name.toLowerCase().includes(query) ||
          account?.name.toLowerCase().includes(query)
        );
      });
    }
    if (accountIds.length > 0) items = items.filter((r) => accountIds.includes(r.account_id));
    if (categoryFilters.length > 0) {
      items = items.filter((r) => categoryFilters.some((token) => matchesCategoryFilter(r, token)));
    }
    if (paymentTypes.length > 0) items = items.filter((r) => paymentTypes.includes(r.payment_type));
    if (direction !== "all") items = items.filter((r) => r.direction === direction);
    if (minAmount != null) items = items.filter((r) => Number(r.amount) >= minAmount);
    if (maxAmount != null) items = items.filter((r) => Number(r.amount) <= maxAmount);

    return [...items].sort((a, b) => {
      switch (sortBy) {
        case "date_asc":
          return a.date.localeCompare(b.date);
        case "date_desc":
          return b.date.localeCompare(a.date);
        case "amount_asc":
          return Number(a.amount) - Number(b.amount);
        case "amount_desc":
          return Number(b.amount) - Number(a.amount);
      }
    });
  }, [
    recordsQuery.data,
    search,
    accountById,
    categoryById,
    subcategoryById,
    accountIds,
    categoryFilters,
    paymentTypes,
    direction,
    minAmount,
    maxAmount,
    sortBy,
  ]);

  const groupedByDay = useMemo(() => {
    if (!sortBy.startsWith("date")) return null;
    const groups = new Map<string, LedgerRecord[]>();
    for (const record of filteredRecords) {
      if (!groups.has(record.date)) groups.set(record.date, []);
      groups.get(record.date)!.push(record);
    }
    return Array.from(groups.entries());
  }, [filteredRecords, sortBy]);

  const totalNet = filteredRecords.reduce((sum, r) => sum + signedAmount(r), 0);
  const selectableIds = filteredRecords.filter((r) => !r.installment_purchase_id).map((r) => r.id);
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
    paymentTypes.length > 0 ||
    direction !== "all" ||
    minAmount != null ||
    maxAmount != null;

  function resetFilters() {
    setSearch("");
    setAccountIds([]);
    setCategoryFilters([]);
    setPaymentTypes([]);
    setDirection("all");
    setMinAmount(null);
    setMaxAmount(null);
  }

  function renderRow(record: LedgerRecord) {
    const category = record.category_id ? categoryById.get(record.category_id) : undefined;
    const subcategory = record.subcategory_id
      ? subcategoryById.get(record.subcategory_id)
      : undefined;
    const categoryLabel = subcategory
      ? category
        ? `${category.name} › ${subcategory.name}`
        : subcategory.name
      : category?.name;
    const account = accountById.get(record.account_id);
    const editable = !record.installment_purchase_id;
    return (
      <div
        key={record.id}
        className="list-row"
        style={{ cursor: editable ? "pointer" : "default" }}
        onClick={() => editable && setEditingRecord(record)}
      >
        <Checkbox
          checked={selectedIds.has(record.id)}
          disabled={!editable}
          onClick={(e) => e.stopPropagation()}
          onChange={() => toggleOne(record.id)}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {account && <Tag color={account.color}>{account.name}</Tag>}
            {category ? <Tag color={category.color}>{categoryLabel}</Tag> : "—"}
            {record.installment_number && <Tag color="blue">{record.installment_number}ª</Tag>}
            <Tag>{PAYMENT_TYPE_LABELS[record.payment_type]}</Tag>
          </div>
          {record.note && (
            <div
              style={{
                color: "rgba(0,0,0,0.65)",
                fontSize: 13,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {record.note}
            </div>
          )}
        </div>
        <Money
          value={record.direction === "expense" ? `-${record.amount}` : record.amount}
          colorize
        />
        {editable && (
          <Popconfirm
            title="Excluir record?"
            onConfirm={(e) => {
              e?.stopPropagation();
              removeMutation.mutate(record.id);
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
        <Typography.Title level={3}>Records</Typography.Title>
        <Empty description="Crie uma conta para começar" />
      </div>
    );
  }

  return (
    <div>
      <Typography.Title level={3} style={{ marginBottom: 16 }}>
        Records
      </Typography.Title>

      <Space wrap style={{ marginBottom: 16 }}>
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
          options={accounts.map((a) => ({ value: a.id, label: a.name }))}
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
        <Select
          mode="multiple"
          allowClear
          placeholder="Forma de pagamento"
          style={{ minWidth: 180 }}
          maxTagCount="responsive"
          optionFilterProp="label"
          value={paymentTypes}
          onChange={setPaymentTypes}
          options={Object.entries(PAYMENT_TYPE_LABELS).map(([value, label]) => ({ value, label }))}
        />
        <Segmented<"all" | RecordDirection>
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
            {filteredRecords.length} record{filteredRecords.length === 1 ? "" : "s"} encontrado
            {filteredRecords.length === 1 ? "" : "s"}
          </Typography.Text>
        </Space>
        <Space size="middle">
          {selectedIds.size > 0 && (
            <Popconfirm
              title={`Excluir ${selectedIds.size} record(s)?`}
              onConfirm={() => bulkRemoveMutation.mutate([...selectedIds])}
            >
              <Button danger loading={bulkRemoveMutation.isPending}>
                Excluir selecionados ({selectedIds.size})
              </Button>
            </Popconfirm>
          )}
          <Typography.Text strong>
            Total: <Money value={totalNet} colorize />
          </Typography.Text>
        </Space>
      </Row>

      {recordsQuery.isLoading ? (
        <Spin />
      ) : filteredRecords.length === 0 ? (
        <Empty description="Nenhum record encontrado" />
      ) : groupedByDay ? (
        <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
          {groupedByDay.map(([date, records]) => (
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
                <Money value={records.reduce((sum, r) => sum + signedAmount(r), 0)} colorize />
              </div>
              <Space orientation="vertical" size={4} style={{ width: "100%" }}>
                {records.map(renderRow)}
              </Space>
            </div>
          ))}
        </Space>
      ) : (
        <Space orientation="vertical" size={4} style={{ width: "100%" }}>
          {filteredRecords.map(renderRow)}
        </Space>
      )}

      <AddRecordModal
        open={!!editingRecord}
        record={editingRecord}
        onClose={() => setEditingRecord(null)}
      />
    </div>
  );
}
