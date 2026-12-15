import { useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Empty, Select, Space, Table, Typography, Upload, message } from "antd";
import { InboxOutlined } from "@ant-design/icons";
import type { UploadFile } from "antd";
import dayjs from "dayjs";
import { invoiceImportsApi } from "../api/invoiceImports";
import { useAccounts } from "../context/AccountContext";
import { AccountSelector } from "../components/AccountSelector";
import { formatMoney } from "../components/Money";
import type { ParsedTransaction } from "../api/types";

const BANK_OPTIONS = [{ value: "inter", label: "Banco Inter" }];

/** Upload a bank's credit-card invoice PDF, parse it server-side into
 * candidate expense transactions (bill payments / auto-debit payments are
 * already excluded by the parser), let the user drop any misread rows via
 * the table's checkboxes, then bulk-create the rest as plain expense
 * transactions on the chosen account. Category stays unset — the user
 * assigns it later on the Transações page, same as any manually-typed
 * transaction.
 */
export function ImportInvoicePage() {
  const { selectedAccountId } = useAccounts();
  const queryClient = useQueryClient();

  const [bank, setBank] = useState("inter");
  const [file, setFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<ParsedTransaction[] | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<React.Key[]>([]);

  const parseMutation = useMutation({
    mutationFn: () => invoiceImportsApi.parse(file!, bank),
    onSuccess: (data) => {
      setParsed(data.transactions);
      setSelectedKeys(data.transactions.map((_, index) => index));
    },
    onError: () => message.error("Não foi possível ler essa fatura."),
  });

  const confirmMutation = useMutation({
    mutationFn: () =>
      invoiceImportsApi.confirm({
        account_id: selectedAccountId!,
        transactions: selectedKeys.map((key) => parsed![key as number]),
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      message.success(`${created.length} transação(ões) importada(s).`);
      setFile(null);
      setParsed(null);
      setSelectedKeys([]);
    },
    onError: () => message.error("Não foi possível importar as transações."),
  });

  const selectedTotal = selectedKeys.reduce<number>(
    (sum, key) => sum + Number(parsed![key as number].amount),
    0,
  );

  return (
    <div>
      <PageHeader
        title="Importar fatura"
        subtitle="Envie o PDF da fatura do cartão, confira as linhas e escolha o que lançar."
      />

      <Space direction="vertical" size="middle" style={{ width: "100%", maxWidth: 480 }}>
        <div>
          <Typography.Text strong>Banco</Typography.Text>
          <Select
            style={{ width: "100%", marginTop: 4 }}
            value={bank}
            onChange={setBank}
            options={BANK_OPTIONS}
          />
        </div>
        <div>
          <Typography.Text strong>Conta de destino</Typography.Text>
          <div style={{ marginTop: 4 }}>
            <AccountSelector />
          </div>
        </div>
        <Upload.Dragger
          accept="application/pdf"
          maxCount={1}
          fileList={file ? [{ uid: "1", name: file.name, status: "done" } as UploadFile] : []}
          beforeUpload={(uploadFile) => {
            setFile(uploadFile);
            setParsed(null);
            return false;
          }}
          onRemove={() => {
            setFile(null);
            setParsed(null);
          }}
        >
          <p className="ant-upload-drag-icon">
            <InboxOutlined />
          </p>
          <p className="ant-upload-text">Clique ou arraste o PDF da fatura aqui</p>
        </Upload.Dragger>
        <Button
          type="primary"
          disabled={!file || !selectedAccountId}
          loading={parseMutation.isPending}
          onClick={() => parseMutation.mutate()}
        >
          Analisar fatura
        </Button>
      </Space>

      {parsed && (
        <div style={{ marginTop: 32 }}>
          {parsed.length === 0 ? (
            <Empty description="Nenhum gasto encontrado nessa fatura" />
          ) : (
            <>
              <Alert
                style={{ marginBottom: 16 }}
                type="info"
                showIcon
                message="Confira as transações detectadas antes de importar"
                description="Pagamentos de fatura e débito automático já foram excluídos automaticamente. Desmarque qualquer linha que não deva ser importada — categoria e outros detalhes você ajusta depois na página de Transações."
              />
              <Table<ParsedTransaction>
                rowKey={(_, index) => index!}
                dataSource={parsed}
                pagination={false}
                rowSelection={{
                  selectedRowKeys: selectedKeys,
                  onChange: setSelectedKeys,
                }}
                columns={[
                  {
                    title: "Data",
                    dataIndex: "date",
                    width: 120,
                    render: (date: string) => dayjs(date).format("DD/MM/YYYY"),
                  },
                  { title: "Descrição", dataIndex: "description" },
                  {
                    title: "Valor",
                    dataIndex: "amount",
                    width: 140,
                    align: "right",
                    render: (amount: string) => formatMoney(amount),
                  },
                ]}
              />
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginTop: 16,
                }}
              >
                <Typography.Text strong>
                  {selectedKeys.length} selecionada(s) — total {formatMoney(String(selectedTotal))}
                </Typography.Text>
                <Button
                  type="primary"
                  disabled={selectedKeys.length === 0}
                  loading={confirmMutation.isPending}
                  onClick={() => confirmMutation.mutate()}
                >
                  Confirmar importação ({selectedKeys.length})
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
