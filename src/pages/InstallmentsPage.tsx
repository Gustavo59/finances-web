import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Empty, Listy, Popconfirm, Progress, Row, Spin, Typography } from "antd";
import dayjs from "dayjs";
import { installmentsApi } from "../api/installments";
import { useAccounts } from "../context/AccountContext";
import { AccountSelector } from "../components/AccountSelector";
import { formatMoney } from "../components/Money";

/** Lists installment purchases for the selected account with a
 * paid/pending progress bar and delete. Creation happens exclusively via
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

  const removeMutation = useMutation({
    mutationFn: installmentsApi.remove,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["installment-purchases"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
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
    </div>
  );
}
