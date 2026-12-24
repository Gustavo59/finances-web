import { memo } from "react";
import { Button, Checkbox, Popconfirm, Tag } from "antd";
import { DeleteOutlined } from "@ant-design/icons";
import type {
  Account,
  Category,
  Goal,
  SpendingLimit,
  Subcategory,
  Transaction,
  Transfer,
  Trip,
} from "../api/types";
import { formatCurrency } from "../utils/currency";
import { Money } from "./Money";

/** What the ids on a transaction point at. */
interface Lookup {
  accountById: Map<string, Account>;
  categoryById: Map<string, Category>;
  subcategoryById: Map<string, Subcategory>;
  transferById: Map<string, Transfer>;
  goalById: Map<string, Goal>;
  limitById: Map<string, SpendingLimit>;
  tripById: Map<string, Trip>;
}

/** One line of the Transações list. Memoized: a year has about a thousand of
 * them, and ticking one box or typing in the search must not redraw them all —
 * so every prop has to keep its identity between the page's renders. */
export const TransactionRow = memo(function TransactionRow({
  transaction,
  lookup,
  selected,
  onToggle,
  onEdit,
  onEditTransfer,
  onRemove,
}: {
  transaction: Transaction;
  lookup: Lookup;
  selected: boolean;
  onToggle: (id: string) => void;
  onEdit: (transaction: Transaction) => void;
  onEditTransfer: (transfer: Transfer) => void;
  onRemove: (id: string) => void;
}) {
  const category = transaction.category_id
    ? lookup.categoryById.get(transaction.category_id)
    : undefined;
  const subcategory = transaction.subcategory_id
    ? lookup.subcategoryById.get(transaction.subcategory_id)
    : undefined;
  const categoryLabel = subcategory
    ? category
      ? `${category.name} › ${subcategory.name}`
      : subcategory.name
    : category?.name;
  const account = lookup.accountById.get(transaction.account_id);
  const transfer = transaction.transfer_id
    ? lookup.transferById.get(transaction.transfer_id)
    : undefined;
  const editable = !transaction.installment_purchase_id && !transaction.transfer_id;
  const otherAccount = transfer
    ? lookup.accountById.get(
        transaction.direction === "expense" ? transfer.to_account_id : transfer.from_account_id,
      )
    : undefined;
  const title =
    transaction.note ||
    (transaction.transfer_id
      ? `Transferência ${transaction.direction === "expense" ? "para" : "de"} ${otherAccount?.name ?? "outra conta"}`
      : (categoryLabel ?? "Sem categoria"));
  return (
    <div
      className="list-row"
      style={{ cursor: editable || transfer ? "pointer" : "default" }}
      onClick={() => (editable ? onEdit(transaction) : transfer && onEditTransfer(transfer))}
    >
      <Checkbox
        checked={selected}
        disabled={!editable}
        aria-label={`Selecionar ${title}`}
        onClick={(e) => e.stopPropagation()}
        onChange={() => onToggle(transaction.id)}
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
          {editable || transfer ? (
            <button type="button" className="text-button">
              {title}
            </button>
          ) : (
            title
          )}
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
            <Tag bordered={false}>
              🎯 {lookup.goalById.get(transaction.goal_id)?.name ?? "Meta"}
            </Tag>
          )}
          {transaction.limit_id && (
            <Tag bordered={false}>
              {lookup.limitById.get(transaction.limit_id)?.name ?? "Limite"}
            </Tag>
          )}
          {transaction.trip_id && (
            <Tag bordered={false}>
              ✈ {lookup.tripById.get(transaction.trip_id)?.name ?? "Viagem"}
            </Tag>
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
            onRemove(transaction.id);
          }}
          onCancel={(e) => e?.stopPropagation()}
        >
          <Button
            danger
            type="text"
            size="small"
            icon={<DeleteOutlined />}
            aria-label={`Excluir ${title}`}
            onClick={(e) => e.stopPropagation()}
          />
        </Popconfirm>
      )}
    </div>
  );
});
