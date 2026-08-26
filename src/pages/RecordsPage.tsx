import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Button,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Segmented,
  Select,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import type { ColumnsType } from "antd/es/table";
import { recordsApi } from "../api/records";
import { categoriesApi } from "../api/categories";
import { useAccounts } from "../context/AccountContext";
import { AccountSelector } from "../components/AccountSelector";
import { Money } from "../components/Money";
import type { LedgerRecord, RecordDirection } from "../api/types";

const PAYMENT_TYPE_LABELS: Record<string, string> = {
  cash: "Dinheiro",
  debit_card: "Débito",
  credit_card: "Crédito",
  pix: "Pix",
  transfer: "Transferência",
  other: "Outro",
};

export function RecordsPage() {
  const { selectedAccountId } = useAccounts();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const recordsQuery = useQuery({
    queryKey: ["records", selectedAccountId],
    queryFn: () => recordsApi.list({ account_id: selectedAccountId! }),
    enabled: !!selectedAccountId,
  });

  const categoriesQuery = useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list });

  const createMutation = useMutation({
    mutationFn: recordsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["records"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setModalOpen(false);
      form.resetFields();
    },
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
      render: (type) => PAYMENT_TYPE_LABELS[type] ?? type,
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
        <Row gutter={12}>
          <AccountSelector />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
            Novo record
          </Button>
        </Row>
      </Row>

      <Table
        rowKey="id"
        columns={columns}
        dataSource={recordsQuery.data ?? []}
        loading={recordsQuery.isLoading}
      />

      <Modal
        title="Novo record"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ direction: "expense", payment_type: "other", date: dayjs() }}
          onFinish={(values) =>
            createMutation.mutate({
              ...values,
              account_id: selectedAccountId,
              date: values.date.format("YYYY-MM-DD"),
              amount: String(values.amount),
            })
          }
        >
          <Form.Item name="direction" label="Tipo" rules={[{ required: true }]}>
            <Segmented<RecordDirection>
              options={[
                { label: "Gasto", value: "expense" },
                { label: "Receita", value: "income" },
              ]}
            />
          </Form.Item>
          <Form.Item name="amount" label="Valor" rules={[{ required: true }]}>
            <InputNumber min={0.01} step={0.01} precision={2} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="date" label="Data" rules={[{ required: true }]}>
            <DatePicker style={{ width: "100%" }} format="DD/MM/YYYY" />
          </Form.Item>
          <Form.Item name="category_id" label="Categoria">
            <Select
              allowClear
              placeholder="Selecione"
              options={categoriesQuery.data?.map((c) => ({ value: c.id, label: c.name }))}
            />
          </Form.Item>
          <Form.Item name="payment_type" label="Forma de pagamento">
            <Select
              options={Object.entries(PAYMENT_TYPE_LABELS).map(([value, label]) => ({
                value,
                label,
              }))}
            />
          </Form.Item>
          <Form.Item name="note" label="Nota">
            <Input placeholder="Ex: Uber para o trabalho" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
