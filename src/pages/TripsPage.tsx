import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Button,
  Card,
  DatePicker,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Typography,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { tripsApi } from "../api/trips";
import { transactionsApi } from "../api/transactions";
import { categoriesApi } from "../api/categories";
import type { Transaction, Trip } from "../api/types";
import { PageHeader } from "../components/PageHeader";
import { formatMoney } from "../components/Money";
import { TransactionEditor } from "../components/TransactionEditor";
import { useAccounts } from "../context/AccountContext";
import { formatCurrency } from "../utils/currency";

/** Trips: what each one cost, adding up every transaction tagged with it —
 * from any verba or wallet, in any currency. Wallet spending in another
 * currency is valued by what that currency cost (the API's average cost),
 * and reimbursements (a friend paying back) reduce the total. */
export function TripsPage() {
  const trips = useQuery({ queryKey: ["trips"], queryFn: tripsApi.list }).data ?? [];
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<Trip | "new" | null>(null);
  const [form] = Form.useForm<{ name: string; dates: [Dayjs, Dayjs]; note?: string }>();
  const current = trips.find((t) => t.id === selected) ?? trips[0];

  const save = useMutation({
    mutationFn: (v: { name: string; dates: [Dayjs, Dayjs]; note?: string }) => {
      const body = {
        name: v.name.trim(),
        start_date: v.dates[0].format("YYYY-MM-DD"),
        end_date: v.dates[1].format("YYYY-MM-DD"),
        note: v.note?.trim() || null,
      };
      return editing === "new" ? tripsApi.create(body) : tripsApi.update(editing!.id, body);
    },
    onSuccess: (trip) => {
      setSelected(trip.id);
      setEditing(null);
    },
  });
  const remove = useMutation({
    mutationFn: tripsApi.remove,
    onSuccess: () => {
      setSelected(null);
    },
  });
  const open = (trip: Trip | "new") => {
    form.resetFields();
    if (trip !== "new")
      form.setFieldsValue({
        name: trip.name,
        dates: [dayjs(trip.start_date), dayjs(trip.end_date)],
        note: trip.note ?? undefined,
      });
    setEditing(trip);
  };

  return (
    <div>
      <PageHeader
        title="Viagens"
        subtitle="Quanto cada viagem custou: tudo marcado com ela, de qualquer verba ou carteira, em qualquer moeda."
        actions={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => open("new")}>
            Nova viagem
          </Button>
        }
      />
      {trips.length === 0 ? (
        <Card>
          <Empty description="Nenhuma viagem. Crie uma e marque os gastos dela ao lançar — lançamentos dentro das datas já vêm marcados." />
        </Card>
      ) : (
        <div className="future-top">
          <Card size="small" title="Viagens">
            {trips.map((t) => (
              <div
                key={t.id}
                className="list-row"
                style={{
                  cursor: "pointer",
                  background: current?.id === t.id ? "#f1f5f9" : undefined,
                  borderRadius: 6,
                }}
                onClick={() => setSelected(t.id)}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 500 }}>
                    <button type="button" className="text-button">
                      {t.name}
                    </button>
                  </div>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {dayjs(t.start_date).format("DD/MM/YYYY")} a{" "}
                    {dayjs(t.end_date).format("DD/MM/YYYY")}
                  </div>
                </div>
              </div>
            ))}
          </Card>
          {current && (
            <TripDetail
              trip={current}
              onEdit={() => open(current)}
              onRemove={() => remove.mutate(current.id)}
            />
          )}
        </div>
      )}
      <Modal
        title={editing === "new" ? "Nova viagem" : "Editar viagem"}
        open={editing !== null}
        onCancel={() => setEditing(null)}
        onOk={() => form.submit()}
        confirmLoading={save.isPending}
      >
        <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)}>
          <Form.Item name="name" label="Nome" rules={[{ required: true, whitespace: true }]}>
            <Input placeholder="Ex: Japão dez/26" />
          </Form.Item>
          <Form.Item
            name="dates"
            label="Datas"
            rules={[{ required: true }]}
            tooltip="Lançamentos novos dentro dessas datas já vêm marcados com a viagem."
          >
            <DatePicker.RangePicker format="DD/MM/YYYY" style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="note" label="Observação">
            <Input />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

function TripDetail({
  trip,
  onEdit,
  onRemove,
}: {
  trip: Trip;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { allAccounts } = useAccounts();
  const [editing, setEditing] = useState<Transaction | null>(null);
  const summary = useQuery({
    queryKey: ["transactions", "trip-summary", trip.id],
    queryFn: () => tripsApi.summary(trip.id),
  }).data;
  const transactions = useQuery({
    queryKey: ["transactions", "trip", trip.id],
    queryFn: () => transactionsApi.list({ trip_id: trip.id }),
  }).data;
  const categories = useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list }).data ?? [];
  const categoryName = (id: string | null) =>
    categories.find((c) => c.id === id)?.name ?? "Sem categoria";
  const rows = (transactions ?? []).filter((t) => !t.transfer_id);
  const valueOf = (t: Transaction) => Number(summary?.values[t.id] ?? 0);

  return (
    <Card
      size="small"
      title={trip.name}
      extra={
        <Space>
          <Button size="small" onClick={onEdit}>
            Editar
          </Button>
          <Popconfirm
            title="Excluir viagem?"
            description="Os lançamentos continuam, só sem a marcação."
            onConfirm={onRemove}
          >
            <Button size="small" danger>
              Excluir
            </Button>
          </Popconfirm>
        </Space>
      }
    >
      <div className="history-stat__label muted">Custou</div>
      <div style={{ fontSize: 26, fontWeight: 600 }} className="num">
        {formatMoney(summary?.total ?? 0)}
      </div>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        Gastos em outra moeda valem o que essa moeda custou (taxas de câmbio incluídas); reembolsos
        descontam.
      </Typography.Text>
      <div style={{ display: "flex", gap: 24, flexWrap: "wrap", margin: "12px 0" }}>
        {(summary?.by_currency ?? []).map((c) => {
          const back = Number(c.spent) < 0;
          return (
            <div key={c.currency}>
              <div className="muted" style={{ fontSize: 12 }}>
                {back ? `Voltou em ${c.currency}` : `Em ${c.currency}`}
              </div>
              <div className="num" style={{ fontWeight: 600 }}>
                {formatCurrency(Math.abs(Number(c.spent)), c.currency)}
              </div>
              {c.currency !== "BRL" && (
                <div className="muted num" style={{ fontSize: 12 }}>
                  ≈ {formatMoney(Math.abs(Number(c.value)))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {(summary?.by_category ?? []).length > 0 && (
        <div style={{ marginBottom: 12 }}>
          {summary!.by_category.map((c) => (
            <div
              key={c.category_id ?? "none"}
              style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}
            >
              <span>{categoryName(c.category_id)}</span>
              <span className="num">{formatMoney(c.value)}</span>
            </div>
          ))}
        </div>
      )}
      <Table<Transaction>
        scroll={{ x: "max-content" }}
        rowKey="id"
        size="small"
        dataSource={rows}
        rowClassName="budget-row"
        onRow={(t) => ({ onClick: () => setEditing(t) })}
        pagination={{ pageSize: 15, hideOnSinglePage: true, showSizeChanger: false }}
        columns={[
          { title: "Data", dataIndex: "date", render: (d: string) => dayjs(d).format("DD/MM") },
          {
            title: "Descrição",
            render: (_, t) => (
              <button type="button" className="text-button">
                {t.note || categoryName(t.category_id)}
              </button>
            ),
          },
          {
            title: "Verba ou carteira",
            dataIndex: "account_id",
            render: (id: string) => allAccounts.find((a) => a.id === id)?.name,
          },
          {
            title: "Valor",
            align: "right",
            render: (_, t) => {
              const sign = t.direction === "expense" ? "-" : "+";
              return (
                <span className="num">
                  {sign}
                  {formatCurrency(t.amount, t.currency)}
                  {t.currency !== "BRL" && (
                    <span className="muted" style={{ fontSize: 12 }}>
                      {" "}
                      ({formatMoney(Math.abs(valueOf(t)))})
                    </span>
                  )}
                </span>
              );
            },
          },
        ]}
      />
      <TransactionEditor transaction={editing} onClose={() => setEditing(null)} />
    </Card>
  );
}
