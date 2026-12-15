import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Empty, Listy, Popconfirm, Progress, Row, Spin, Tag, Typography } from "antd";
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
      <Row justify="space-between" align="middle" style={{ marginBottom: 24 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          Parcelamentos
        </Typography.Title>
        <AccountSelector />
      </Row>

      {purchasesQuery.isLoading ? (
        <Spin />
      ) : (purchasesQuery.data?.length ?? 0) === 0 ? (
        <Empty description="Nenhuma compra parcelada ainda — use o botão “+ Transação” e marque “Parcelado?”" />
      ) : (
        <Listy
          items={purchasesQuery.data!}
          rowKey="id"
          itemRender={(purchase) => {
            const paidCount = purchase.transactions.filter(
              (t) => dayjs(t.date).isBefore(today, "day") || dayjs(t.date).isSame(today, "day"),
            ).length;
            const remaining = purchase.transactions
              .filter((t) => dayjs(t.date).isAfter(today, "day"))
              .reduce((sum, t) => sum + Number(t.amount), 0);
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
                    {purchase.settled_on && (
                      <Tag color="green" style={{ marginLeft: 8 }}>
                        quitado em {dayjs(purchase.settled_on).format("DD/MM/YYYY")}
                      </Tag>
                    )}
                  </div>
                </div>
                <Row align="middle" gutter={16}>
                  <div style={{ width: 160 }}>
                    <Progress
                      percent={Math.round((paidCount / purchase.installment_count) * 100)}
                      format={() => `${paidCount}/${purchase.installment_count}`}
                    />
                  </div>
                  {remaining > 0 && !purchase.settled_on && (
                    <Popconfirm
                      title={`Quitar ${formatMoney(remaining)} hoje?`}
                      description="As parcelas que faltam saem da verba hoje e deixam de ser comprometidas. Dá para desfazer."
                      onConfirm={() => settleMutation.mutate(purchase.id)}
                    >
                      <Button type="link">Quitar</Button>
                    </Popconfirm>
                  )}
                  {purchase.settled_on && (
                    <Popconfirm
                      title="Desfazer quitação?"
                      description="As parcelas voltam às datas originais."
                      onConfirm={() => unsettleMutation.mutate(purchase.id)}
                    >
                      <Button type="link">Desfazer quitação</Button>
                    </Popconfirm>
                  )}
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
    </div>
  );
}
