import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Button,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  Listy,
  Modal,
  Popconfirm,
  Progress,
  Row,
  Select,
  Spin,
  Typography,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { installmentsApi } from "../api/installments";
import { categoriesApi } from "../api/categories";
import { subcategoriesApi } from "../api/subcategories";
import { useAccounts } from "../context/AccountContext";
import { AccountSelector } from "../components/AccountSelector";
import { formatMoney } from "../components/Money";

export function InstallmentsPage() {
  const { selectedAccountId } = useAccounts();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const purchasesQuery = useQuery({
    queryKey: ["installment-purchases", selectedAccountId],
    queryFn: () => installmentsApi.list(selectedAccountId!),
    enabled: !!selectedAccountId,
  });

  const categoriesQuery = useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list });
  const subcategoriesQuery = useQuery({
    queryKey: ["subcategories"],
    queryFn: () => subcategoriesApi.list(),
  });
  const categoryId = Form.useWatch("category_id", form);
  const subcategoryOptions = (subcategoriesQuery.data ?? [])
    .filter((s) => s.category_id === categoryId)
    .map((s) => ({ value: s.id, label: s.name }));

  const createMutation = useMutation({
    mutationFn: installmentsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["installment-purchases"] });
      queryClient.invalidateQueries({ queryKey: ["records"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setModalOpen(false);
      form.resetFields();
    },
  });

  const removeMutation = useMutation({
    mutationFn: installmentsApi.remove,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["installment-purchases"] });
      queryClient.invalidateQueries({ queryKey: ["records"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  if (!selectedAccountId) {
    return (
      <div>
        <Typography.Title level={3}>Parcelamentos</Typography.Title>
        <Empty description="Crie uma conta para começar" />
      </div>
    );
  }

  const today = dayjs();

  return (
    <div>
      <Row justify="space-between" align="middle" style={{ marginBottom: 24 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          Parcelamentos
        </Typography.Title>
        <Row gutter={12}>
          <AccountSelector />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
            Nova compra parcelada
          </Button>
        </Row>
      </Row>

      {purchasesQuery.isLoading ? (
        <Spin />
      ) : (purchasesQuery.data?.length ?? 0) === 0 ? (
        <Empty description="Nenhuma compra parcelada ainda" />
      ) : (
        <Listy
          items={purchasesQuery.data!}
          rowKey="id"
          itemRender={(purchase) => {
            const paidCount = purchase.records.filter(
              (r) => dayjs(r.date).isBefore(today, "day") || dayjs(r.date).isSame(today, "day"),
            ).length;
            return (
              <Row
                justify="space-between"
                align="middle"
                style={{ padding: "12px 0", borderBottom: "1px solid #f0f0f0" }}
              >
                <div>
                  <div>
                    {purchase.description} — {formatMoney(purchase.total_amount)} em{" "}
                    {purchase.installment_count}x
                  </div>
                  <div style={{ color: "rgba(0,0,0,0.45)", fontSize: 12 }}>
                    1ª parcela em {dayjs(purchase.first_due_date).format("DD/MM/YYYY")}
                  </div>
                </div>
                <Row align="middle" gutter={16}>
                  <div style={{ width: 160 }}>
                    <Progress
                      percent={Math.round((paidCount / purchase.installment_count) * 100)}
                      format={() => `${paidCount}/${purchase.installment_count}`}
                    />
                  </div>
                  <Popconfirm
                    title="Excluir compra parcelada?"
                    description="Remove todas as parcelas, inclusive as já lançadas no saldo."
                    onConfirm={() => removeMutation.mutate(purchase.id)}
                  >
                    <Button danger type="link">
                      Excluir
                    </Button>
                  </Popconfirm>
                </Row>
              </Row>
            );
          }}
        />
      )}

      <Modal
        title="Nova compra parcelada"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ installment_count: 2, first_due_date: dayjs() }}
          onValuesChange={(changed) => {
            if ("category_id" in changed) form.setFieldValue("subcategory_id", undefined);
          }}
          onFinish={(values) =>
            createMutation.mutate({
              ...values,
              account_id: selectedAccountId,
              first_due_date: values.first_due_date.format("YYYY-MM-DD"),
              total_amount: String(values.total_amount),
            })
          }
        >
          <Form.Item name="description" label="Descrição" rules={[{ required: true }]}>
            <Input placeholder="Ex: Notebook novo" />
          </Form.Item>
          <Form.Item name="total_amount" label="Valor total" rules={[{ required: true }]}>
            <InputNumber min={0.01} step={0.01} precision={2} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item
            name="installment_count"
            label="Número de parcelas"
            rules={[{ required: true }]}
          >
            <InputNumber min={2} max={48} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="first_due_date" label="Data da 1ª parcela" rules={[{ required: true }]}>
            <DatePicker style={{ width: "100%" }} format="DD/MM/YYYY" />
          </Form.Item>
          <Form.Item name="category_id" label="Categoria">
            <Select
              allowClear
              placeholder="Selecione"
              options={categoriesQuery.data?.map((c) => ({ value: c.id, label: c.name }))}
            />
          </Form.Item>
          <Form.Item name="subcategory_id" label="Subcategoria (opcional)">
            <Select
              allowClear
              disabled={!categoryId}
              placeholder={categoryId ? "Selecione" : "Escolha uma categoria primeiro"}
              options={subcategoryOptions}
            />
          </Form.Item>
          <Form.Item name="note" label="Nota">
            <Input placeholder="Opcional" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
