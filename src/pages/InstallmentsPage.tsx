import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ActiveFilters } from "../components/ActiveFilters";
import { PageHeader } from "../components/PageHeader";
import { Button, Empty, Input, Popconfirm, Progress, Segmented, Space, Spin, Tag } from "antd";
import { Select } from "../components/Select";
import { CheckOutlined, CreditCardOutlined, SearchOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { categoriesApi } from "../api/categories";
import { installmentsApi } from "../api/installments";
import type { InstallmentPurchase } from "../api/types";
import { AddTransactionModal } from "../components/AddTransactionModal";
import { useAccounts } from "../context/AccountContext";
import { formatMoney } from "../components/Money";
import { useUrlState } from "../hooks/useUrlState";
import { matchesSearch } from "../utils/text";

type Status = "open" | "done" | "all";

/** Lists every account's installment purchases together (each tagged with
 * its account, filterable by status, account, category and text) with a
 * paid/pending progress bar, "Quitar" (pay off what is left today, undoable)
 * and delete. Creation happens exclusively via
 * the "Parcelado?" toggle on the "+ Transação" flow (see
 * AddTransactionModal) — this page is list/track/delete only.
 */
export function InstallmentsPage() {
  const { accounts } = useAccounts();
  const [accountFilter, setAccountFilter] = useUrlState<string>("verba", "all");
  const [categoryFilter, setCategoryFilter] = useUrlState<string>("categoria", "all");
  const [status, setStatus] = useUrlState<Status>("status", "all");
  const [search, setSearch] = useUrlState<string>("busca", "");
  const clearFilters = () => {
    setAccountFilter("all");
    setCategoryFilter("all");
    setStatus("all");
    setSearch("");
  };
  // Kept while the modal closes, so it doesn't flash back to "Nova transação".
  const [editing, setEditing] = useState<InstallmentPurchase | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const purchasesQuery = useQuery({
    queryKey: ["installment-purchases", "all"],
    queryFn: () => installmentsApi.list(),
  });
  const accountById = new Map(accounts.map((a) => [a.id, a]));
  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: categoriesApi.list,
  });
  const today = dayjs();
  const all = purchasesQuery.data ?? [];
  const isOpen = (p: InstallmentPurchase) =>
    p.transactions.some((t) => dayjs(t.date).isAfter(today, "day"));
  // The status counts what the other filters leave.
  const matching = all.filter(
    (p) =>
      (accountFilter === "all" || p.account_id === accountFilter) &&
      (categoryFilter === "all" || p.category_id === categoryFilter) &&
      (search.trim() === "" || matchesSearch(p.description, search.trim())),
  );
  const openCount = matching.filter(isOpen).length;
  const purchases = matching.filter((p) => status === "all" || isOpen(p) === (status === "open"));
  const used = new Set(all.map((p) => p.category_id));

  const removeMutation = useMutation({ mutationFn: installmentsApi.remove });
  const settleMutation = useMutation({ mutationFn: installmentsApi.settle });
  const unsettleMutation = useMutation({
    mutationFn: installmentsApi.unsettle,
  });

  const stillDue = purchases
    .flatMap((p) => p.transactions)
    .filter((t) => dayjs(t.date).isAfter(today, "day"))
    .reduce((sum, t) => sum + Number(t.amount), 0);

  return (
    <div>
      <PageHeader
        title="Parcelamentos"
        subtitle="Compras parceladas: quanto já foi pago, quanto falta e, se quiser, quitar tudo de uma vez."
      />

      {all.length > 0 && (
        <Space wrap className="filter-bar">
          <Input
            prefix={<SearchOutlined />}
            placeholder="Buscar"
            aria-label="Buscar compra"
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 200 }}
          />
          <Segmented<Status>
            value={status}
            onChange={setStatus}
            options={[
              { label: `Todos (${matching.length})`, value: "all" },
              { label: `Em andamento (${openCount})`, value: "open" },
              { label: `Quitados (${matching.length - openCount})`, value: "done" },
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
          <Select
            value={categoryFilter}
            aria-label="Categoria"
            showSearch
            optionFilterProp="label"
            onChange={setCategoryFilter}
            style={{ minWidth: 180 }}
            options={[
              { value: "all", label: "Todas as categorias" },
              ...categories
                .filter((c) => used.has(c.id))
                .map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </Space>
      )}

      <ActiveFilters
        onClear={clearFilters}
        filters={[
          search !== "" && { key: "busca", label: `“${search}”`, onRemove: () => setSearch("") },
          status !== "all" && {
            key: "status",
            label: status === "open" ? "Em andamento" : "Quitados",
            onRemove: () => setStatus("all"),
          },
          accountFilter !== "all" && {
            key: "verba",
            label: accountById.get(accountFilter)?.name ?? "Verba",
            onRemove: () => setAccountFilter("all"),
          },
          categoryFilter !== "all" && {
            key: "categoria",
            label: categories.find((c) => c.id === categoryFilter)?.name ?? "Categoria",
            onRemove: () => setCategoryFilter("all"),
          },
        ]}
      />

      {purchasesQuery.isLoading ? (
        <Spin />
      ) : purchases.length === 0 ? (
        <Empty
          description={
            all.length === 0
              ? "Nenhuma compra parcelada ainda — use o botão “+ Transação” e marque “Parcelado?”"
              : "Nenhuma compra parcelada com esses filtros"
          }
        >
          {all.length > 0 && <Button onClick={clearFilters}>Limpar filtros</Button>}
        </Empty>
      ) : (
        <Space orientation="vertical" size={10} style={{ width: "100%" }}>
          <div className="muted" style={{ fontSize: 13 }}>
            {purchases.length} {purchases.length === 1 ? "compra" : "compras"} · faltam{" "}
            <b className="num" style={{ color: "#0f172a" }}>
              {formatMoney(stillDue)}
            </b>{" "}
            em parcelas
          </div>
          {purchases.map((purchase) => {
            const account = accountById.get(purchase.account_id);
            const paidCount = purchase.transactions.filter(
              (t) => dayjs(t.date).isBefore(today, "day") || dayjs(t.date).isSame(today, "day"),
            ).length;
            const remaining = purchase.transactions
              .filter((t) => dayjs(t.date).isAfter(today, "day"))
              .reduce((sum, t) => sum + Number(t.amount), 0);
            const next = purchase.transactions
              .filter((t) => dayjs(t.date).isAfter(today, "day"))
              .sort((a, b) => a.date.localeCompare(b.date))[0];
            const done = remaining === 0;
            return (
              <div
                key={purchase.id}
                className="list-row list-row--purchase"
                style={{ alignItems: "center" }}
              >
                <div
                  className="icon-bubble"
                  style={{
                    width: 42,
                    height: 42,
                    fontSize: 18,
                  }}
                >
                  {done ? <CheckOutlined /> : <CreditCardOutlined />}
                </div>
                <div className="list-row__text" style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>
                    {purchase.description}
                    {account && (
                      <Tag bordered={false} style={{ marginLeft: 8, fontWeight: 400 }}>
                        <span
                          className="dot"
                          style={{ background: account.color, marginRight: 6 }}
                        />
                        {account.name}
                      </Tag>
                    )}
                    {purchase.settled_on && (
                      <Tag bordered={false} style={{ marginLeft: 8 }}>
                        quitado em {dayjs(purchase.settled_on).format("DD/MM/YYYY")}
                      </Tag>
                    )}
                  </div>
                  <div style={{ color: "#64748b", fontSize: 12 }}>
                    {formatMoney(purchase.total_amount)} em {purchase.installment_count}x de{" "}
                    {formatMoney(purchase.transactions[0]?.amount ?? 0)}
                    {next
                      ? ` · próxima em ${dayjs(next.date).format("DD/MM/YYYY")} · faltam ${formatMoney(remaining)}`
                      : " · tudo pago"}
                  </div>
                </div>
                <div style={{ width: 170 }}>
                  <Progress
                    percent={Math.round((paidCount / purchase.installment_count) * 100)}
                    format={() => `${paidCount}/${purchase.installment_count}`}
                    strokeColor="#334155"
                    size="small"
                  />
                </div>
                {remaining > 0 && !purchase.settled_on && (
                  <Popconfirm
                    title={`Quitar ${formatMoney(remaining)} hoje?`}
                    description="As parcelas que faltam saem da verba hoje e deixam de contar em “Falta pagar”. Dá para desfazer."
                    onConfirm={() => settleMutation.mutate(purchase.id)}
                  >
                    <Button size="small">Quitar</Button>
                  </Popconfirm>
                )}
                {purchase.settled_on && (
                  <Popconfirm
                    title="Desfazer quitação?"
                    description="As parcelas voltam às datas originais."
                    onConfirm={() => unsettleMutation.mutate(purchase.id)}
                  >
                    <Button size="small">Desfazer quitação</Button>
                  </Popconfirm>
                )}
                {!purchase.settled_on && (
                  <Button
                    size="small"
                    type="text"
                    onClick={() => {
                      setEditing(purchase);
                      setEditOpen(true);
                    }}
                  >
                    Editar
                  </Button>
                )}
                <Popconfirm
                  title="Excluir compra parcelada?"
                  description="Remove todas as parcelas, inclusive as já lançadas no saldo."
                  onConfirm={() => removeMutation.mutate(purchase.id)}
                >
                  <Button danger type="text" size="small">
                    Excluir
                  </Button>
                </Popconfirm>
              </div>
            );
          })}
        </Space>
      )}

      <AddTransactionModal open={editOpen} purchase={editing} onClose={() => setEditOpen(false)} />
    </div>
  );
}
