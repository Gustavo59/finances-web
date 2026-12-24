import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Modal, Spin, Table } from "antd";
import dayjs from "dayjs";
import { useNavigate } from "react-router-dom";
import { budgetsApi } from "../api/budgets";
import { categoriesApi } from "../api/categories";
import type { StatementMonth, Transaction } from "../api/types";
import { useAccounts } from "../context/AccountContext";
import { formatMonth } from "../utils/budgets";
import type { TransactionsLink } from "../utils/links";
import { Money, formatMoney } from "./Money";
import { TransactionEditor } from "./TransactionEditor";

/** A verba's balance (or any text about it) that opens where it comes from. */
export function BalanceStatement({
  accountId,
  children,
}: {
  accountId: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    // What is clicked in here, modal included, isn't a click on the row around it.
    <span onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="text-button balance-link"
        title="Ver de onde vem este saldo"
        onClick={() => setOpen(true)}
      >
        {children}
      </button>
      <StatementModal accountId={accountId} open={open} onClose={() => setOpen(false)} />
    </span>
  );
}

/** "Por que está negativo?": the parts that add up to the balance, a line per
 * month, and the largest expenses since it turned negative. Everything is
 * computed by the API (/dashboard/statement). */
function StatementModal({
  accountId,
  open,
  onClose,
}: {
  accountId: string;
  open: boolean;
  onClose: () => void;
}) {
  const { accounts } = useAccounts();
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Transaction | null>(null);
  const name = accounts.find((a) => a.id === accountId)?.name ?? "a verba";
  const statement = useQuery({
    queryKey: ["dashboard", "statement", accountId],
    queryFn: () => budgetsApi.statement(accountId),
    enabled: open,
    throwOnError: false,
  });
  const s = statement.data;
  const categories =
    useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list, throwOnError: false }).data ??
    [];
  const openMonth = (month: string) =>
    navigate("/transactions", { state: { accountId, month } satisfies TransactionsLink });

  const part = (label: string, value: string, sign: "+" | "−" | "") => (
    <div className="mini-row">
      <span>{label}</span>
      <span className="num">
        {sign && `${sign} `}
        {formatMoney(value)}
      </span>
    </div>
  );
  const amount = (value: string) =>
    Number(value) === 0 ? <span className="muted">—</span> : <Money value={value} />;

  return (
    <Modal
      title={
        s && Number(s.balance) < 0
          ? `Por que ${name} está negativo?`
          : `De onde vem o saldo de ${name}`
      }
      open={open}
      onCancel={onClose}
      footer={null}
      width={960}
    >
      {statement.isError ? (
        "Não foi possível carregar. Feche e tente de novo."
      ) : !s ? (
        <Spin className="page-loading" />
      ) : (
        <div className="statement">
          <div>
            {part("Valor mensal recebido", s.allocation, "+")}
            {part("Receitas", s.income, "+")}
            {part("Gastos", s.spending, "−")}
            {part(
              "Transferências (entrou menos saiu)",
              String(Math.abs(Number(s.transfers))),
              Number(s.transfers) < 0 ? "−" : "+",
            )}
            <div className="mini-row statement__total">
              <span>Saldo hoje</span>
              <Money value={s.balance} colorize />
            </div>
          </div>
          <div>
            <div className="statement__heading">
              {s.negative_since
                ? `Maiores gastos desde ${formatMonth(s.negative_since)}, quando ficou negativo`
                : "O saldo está positivo"}
            </div>
            {s.largest.map((t) => (
              <div key={t.id} className="mini-row mini-row--link" onClick={() => setEditing(t)}>
                <div style={{ minWidth: 0 }}>
                  <div className="mini-row__title">
                    <button type="button" className="text-button">
                      {t.note || "Sem nota"}
                    </button>
                  </div>
                  <div className="mini-row__meta">
                    {dayjs(t.date).format("DD/MM/YYYY")}
                    {t.category_id &&
                      ` · ${categories.find((c) => c.id === t.category_id)?.name ?? ""}`}
                  </div>
                </div>
                <span className="mini-row__amount">{formatMoney(t.amount)}</span>
              </div>
            ))}
          </div>
          <Table<StatementMonth>
            className="statement__months"
            size="small"
            rowKey="month"
            pagination={false}
            scroll={{ x: 760, y: 380 }}
            dataSource={[...s.months].reverse()}
            rowClassName="budget-row"
            onRow={(m) => ({ onClick: () => openMonth(m.month) })}
            columns={[
              {
                title: "Mês",
                width: 170,
                render: (_, m) => (
                  <>
                    <button type="button" className="text-button" title="Ver as transações">
                      {formatMonth(m.month)}
                    </button>
                    {m.month === s.negative_since && <span className="muted"> ficou negativo</span>}
                  </>
                ),
              },
              { title: "Valor mensal", align: "right", render: (_, m) => amount(m.allocation) },
              { title: "Receitas", align: "right", render: (_, m) => amount(m.income) },
              { title: "Gastos", align: "right", render: (_, m) => amount(m.spending) },
              { title: "Transferências", align: "right", render: (_, m) => amount(m.transfers) },
              {
                title: "Resultado",
                align: "right",
                render: (_, m) => <Money value={m.result} colorize />,
              },
              {
                title: "Saldo no fim",
                align: "right",
                render: (_, m) => <Money value={m.balance} colorize />,
              },
            ]}
          />
        </div>
      )}
      <TransactionEditor transaction={editing} onClose={() => setEditing(null)} />
    </Modal>
  );
}
