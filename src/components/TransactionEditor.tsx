import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Modal } from "antd";
import dayjs from "dayjs";
import { useNavigate } from "react-router-dom";
import { installmentsApi } from "../api/installments";
import { transfersApi } from "../api/transfers";
import type { Transaction } from "../api/types";
import { AddTransactionModal } from "./AddTransactionModal";
import { TransferModal } from "./TransferModal";

/** Opens a transaction in the form that can change it: its own, its
 * transfer's, or the whole purchase's when it is an installment (a paid-off
 * one says where to undo that first). `transaction` null: closed. */
export function TransactionEditor({
  transaction,
  onClose,
}: {
  transaction: Transaction | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  // Kept while the modal closes, so it doesn't flash as "Nova transação".
  const [last, setLast] = useState(transaction);
  if (transaction && transaction !== last) setLast(transaction);
  const open = transaction !== null;

  const transfer = useQuery({
    queryKey: ["transfers"],
    queryFn: transfersApi.list,
    enabled: Boolean(last?.transfer_id),
  }).data?.find((t) => t.id === last?.transfer_id);
  const purchase = useQuery({
    queryKey: ["installment-purchases", "all"],
    queryFn: () => installmentsApi.list(),
    enabled: Boolean(last?.installment_purchase_id),
  }).data?.find((p) => p.id === last?.installment_purchase_id);

  if (last?.transfer_id)
    return transfer ? <TransferModal open={open} transfer={transfer} onClose={onClose} /> : null;
  if (last?.installment_purchase_id) {
    if (!purchase) return null;
    if (purchase.settled_on)
      return (
        <Modal
          title={purchase.description}
          open={open}
          onCancel={onClose}
          okText="Ver parcelamentos"
          onOk={() => navigate("/installments")}
        >
          Compra quitada em {dayjs(purchase.settled_on).format("DD/MM/YYYY")}. Para mudar alguma
          coisa, desfaça a quitação em Parcelamentos.
        </Modal>
      );
    return <AddTransactionModal open={open} purchase={purchase} onClose={onClose} />;
  }
  return last ? <AddTransactionModal open={open} transaction={last} onClose={onClose} /> : null;
}
