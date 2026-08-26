import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Empty, Popconfirm, Row, Table, Tag, Typography, message } from "antd";
import dayjs from "dayjs";
import type { ColumnsType } from "antd/es/table";
import { recordsApi } from "../api/records";
import { categoriesApi } from "../api/categories";
import { useAccounts } from "../context/AccountContext";
import { AccountSelector } from "../components/AccountSelector";
import { Money } from "../components/Money";
import { PAYMENT_TYPE_LABELS } from "../utils/paymentTypes";
import type { LedgerRecord } from "../api/types";

export function RecordsPage() {
  const { selectedAccountId } = useAccounts();
  const queryClient = useQueryClient();

  const recordsQuery = useQuery({
    queryKey: ["records", selectedAccountId],
    queryFn: () => recordsApi.list({ account_id: selectedAccountId! }),
    enabled: !!selectedAccountId,
  });

  const categoriesQuery = useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list });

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

  const columns: ColumnsType<LedgerRecord> = [
    {
      title: "Data",
      dataIndex: "date",
      render: (date) => dayjs(date).format("DD/MM/YYYY"),
      width: 110,
    },
    { title: "Nota", dataIndex: "note" },
    {
      title: "Categoria",
      dataIndex: "category_id",
      render: (categoryId) => categoriesQuery.data?.find((c) => c.id === categoryId)?.name ?? "—",
    },
    {
      title: "Pagamento",
      dataIndex: "payment_type",
      render: (type) => PAYMENT_TYPE_LABELS[type as keyof typeof PAYMENT_TYPE_LABELS] ?? type,
      width: 130,
    },
    {
      title: "Parcela",
      dataIndex: "installment_number",
      width: 90,
      render: (n) => (n ? <Tag color="blue">{n}ª</Tag> : "—"),
    },
    {
      title: "Valor",
      dataIndex: "amount",
      align: "right",
      render: (amount, record) => (
        <Money value={record.direction === "expense" ? `-${amount}` : amount} colorize />
      ),
    },
    {
      title: "",
      width: 80,
      render: (_, record) =>
        record.installment_purchase_id ? null : (
          <Popconfirm title="Excluir record?" onConfirm={() => removeMutation.mutate(record.id)}>
            <Button danger type="link" size="small">
              Excluir
            </Button>
          </Popconfirm>
        ),
    },
  ];

  if (!selectedAccountId) {
    return (
      <div>
        <Typography.Title level={3}>Records</Typography.Title>
        <Empty description="Crie uma conta para começar" />
      </div>
    );
  }

  return (
    <div>
      <Row justify="space-between" align="middle" style={{ marginBottom: 24 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          Records
        </Typography.Title>
        <AccountSelector />
      </Row>

      <Table
        rowKey="id"
        columns={columns}
        dataSource={recordsQuery.data ?? []}
        loading={recordsQuery.isLoading}
      />
    </div>
  );
}
