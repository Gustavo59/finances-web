import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "../components/PageHeader";
import { Button, Empty, Popconfirm, Progress, Space, Spin, Tag, Typography } from "antd";
import { CheckOutlined, CreditCardOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { installmentsApi } from "../api/installments";
import { useAccounts } from "../context/AccountContext";
import { AccountSelector } from "../components/AccountSelector";
import { formatMoney } from "../components/Money";

/** Lists installment purchases for the selected account with a
 * paid/pending progress bar, "Quitar" (pay off what is left today, undoable)
 * and delete. Creation happens exclusively via
 * the "Parcelado?" toggle on the "+ Transação" flow (see
 * AddTransactionModal) — this page is list/track/delete only.
 */
export function InstallmentsPage() {
  const { selectedAccountId } = useAccounts();
  const queryClient = useQueryClient();

  const purchasesQuery = useQuery({
    queryKey: ["installment-purchases", selectedAccountId],
    queryFn: () => installmentsApi.list(selectedAccountId!),
    enabled: !!selectedAccountId,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["installment-purchases"] });
    queryClient.invalidateQueries({ queryKey: ["transactions"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };
  const removeMutation = useMutation({ mutationFn: installmentsApi.remove, onSuccess: refresh });
  const settleMutation = useMutation({ mutationFn: installmentsApi.settle, onSuccess: refresh });
  const unsettleMutation = useMutation({
    mutationFn: installmentsApi.unsettle,
    onSuccess: refresh,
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
      <PageHeader
        title="Parcelamentos"
        subtitle="Compras parceladas: quanto já foi pago, quanto falta e, se quiser, quitar tudo de uma vez."
        actions={
          <>
            <AccountSelector />
          </>
        }
      />

      {purchasesQuery.isLoading ? (
        <Spin />
      ) : (purchasesQuery.data?.length ?? 0) === 0 ? (
        <Empty description="Nenhuma compra parcelada ainda — use o botão “+ Transação” e marque “Parcelado?”" />
      ) : (
        <Space orientation="vertical" size={10} style={{ width: "100%" }}>
          {purchasesQuery.data!.map((purchase) => {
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
              <div key={purchase.id} className="list-row" style={{ alignItems: "center" }}>
                <div
                  className="icon-bubble"
                  style={{
                    width: 42,
                    height: 42,
                    fontSize: 18,
                    background: done ? "#dcfce7" : "#e0edff",
                    color: done ? "#16a34a" : "#1677ff",
                  }}
                >
                  {done ? <CheckOutlined /> : <CreditCardOutlined />}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>
                    {purchase.description}
                    {purchase.settled_on && (
                      <Tag color="green" bordered={false} style={{ marginLeft: 8 }}>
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
                    status={done ? "success" : "normal"}
                    size="small"
                  />
                </div>
                {remaining > 0 && !purchase.settled_on && (
                  <Popconfirm
                    title={`Quitar ${formatMoney(remaining)} hoje?`}
                    description="As parcelas que faltam saem da verba hoje e deixam de ser comprometidas. Dá para desfazer."
                    onConfirm={() => settleMutation.mutate(purchase.id)}
                  >
                    <Button type="primary" ghost size="small">
                      Quitar
                    </Button>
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
    </div>
  );
}
