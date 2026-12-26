import { useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button, Card, Empty, Table, Tag, Typography, Upload, message } from "antd";
import { Select } from "../components/Select";
import { InboxOutlined } from "@ant-design/icons";
import type { UploadFile } from "antd";
import dayjs from "dayjs";
import { errorText } from "../api/errors";
import { invoiceImportsApi } from "../api/invoiceImports";
import { limitsApi } from "../api/limits";
import { subcategoriesApi } from "../api/subcategories";
import { useAccounts } from "../context/AccountContext";
import { CategorySelect } from "../components/CategorySelect";
import { formatMoney } from "../components/Money";
import type { InvoiceRow, InvoiceRowTags } from "../api/types";

const BANK_OPTIONS = [{ value: "inter", label: "Banco Inter" }];

/** Upload a bank's credit-card invoice PDF, parse it server-side into
 * candidate expenses (bill payments / auto-debit payments are already
 * excluded by the parser), check the rows and bulk-create the ticked ones.
 * What the API recognizes as already launched comes unticked, and each row
 * comes filed like the last similar purchase, to be changed here if needed.
 */
export function ImportInvoicePage() {
  const { accounts, allAccounts, selectedAccountId } = useAccounts();

  const [bank, setBank] = useState("inter");
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<InvoiceRow[] | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<React.Key[]>([]);
  // Where new purchases start everywhere else: the account that gets the rest of the salary.
  const [pickedAccount, setPickedAccount] = useState<string | null>(null);
  const accountId =
    pickedAccount ?? accounts.find((a) => a.receives_remainder)?.id ?? selectedAccountId;

  const limits = useQuery({ queryKey: ["limits"], queryFn: limitsApi.list }).data ?? [];
  const subcategories =
    useQuery({ queryKey: ["subcategories"], queryFn: () => subcategoriesApi.list() }).data ?? [];
  const accountLimits = limits.filter((l) => l.account_id === accountId);
  // A limit belongs to one account: with another one chosen above, the row counts in none.
  const limitOf = (row: InvoiceRow) =>
    accountLimits.some((l) => l.id === row.limit_id) ? row.limit_id : null;

  const clear = () => {
    setRows(null);
    setSelectedKeys([]);
  };
  const change = (index: number, tags: Partial<InvoiceRowTags>) =>
    setRows((all) => all!.map((row, i) => (i === index ? { ...row, ...tags } : row)));

  const parseMutation = useMutation({
    mutationFn: () => invoiceImportsApi.parse(file!, bank),
    onSuccess: (data) => {
      setRows(data.transactions);
      setSelectedKeys(
        data.transactions.flatMap((row, index) => (row.already_launched ? [] : [index])),
      );
    },
    onError: (error) => {
      message.error(`Não foi possível ler essa fatura. ${errorText(error)}`);
    },
  });

  const confirmMutation = useMutation({
    mutationFn: () =>
      invoiceImportsApi.confirm({
        account_id: accountId!,
        transactions: selectedKeys.map((key) => {
          const row = rows![key as number];
          return {
            date: row.date,
            description: row.description,
            amount: row.amount,
            category_id: row.category_id,
            subcategory_id: row.subcategory_id,
            limit_id: limitOf(row),
          };
        }),
      }),
    onSuccess: (created) => {
      message.success(
        `${created.length} ${created.length === 1 ? "transação importada" : "transações importadas"}`,
      );
      setFile(null);
      clear();
    },
    onError: (error) => {
      message.error(`Não foi possível importar as transações. ${errorText(error)}`);
    },
  });

  const total = (list: InvoiceRow[]) => list.reduce((sum, row) => sum + Number(row.amount), 0);
  const launched = (rows ?? []).filter((row) => row.already_launched);
  const selected = selectedKeys.map((key) => rows![key as number]);
  const accountName = (id: string) => allAccounts.find((a) => a.id === id)?.name ?? "";

  return (
    <div>
      <PageHeader
        title="Importar fatura"
        subtitle="Envie o PDF da fatura do cartão, confira as linhas e escolha o que lançar."
      />

      <Card size="small" style={{ marginBottom: 12 }}>
        <div className="import-form">
          <div>
            <Typography.Text strong>Banco</Typography.Text>
            <Select
              aria-label="Banco"
              style={{ width: "100%", marginTop: 4 }}
              value={bank}
              onChange={setBank}
              options={BANK_OPTIONS}
            />
            <Typography.Text strong style={{ display: "block", marginTop: 12 }}>
              Verba de destino
            </Typography.Text>
            <Select
              aria-label="Verba de destino"
              style={{ width: "100%", marginTop: 4 }}
              value={accountId ?? undefined}
              onChange={setPickedAccount}
              options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            />
            <Button
              type="primary"
              block
              style={{ marginTop: 16 }}
              disabled={!file || !accountId}
              loading={parseMutation.isPending}
              onClick={() => parseMutation.mutate()}
            >
              Analisar fatura
            </Button>
          </div>
          <Upload.Dragger
            accept="application/pdf"
            maxCount={1}
            fileList={file ? [{ uid: "1", name: file.name, status: "done" } as UploadFile] : []}
            beforeUpload={(uploadFile) => {
              setFile(uploadFile);
              clear();
              return false;
            }}
            onRemove={() => {
              setFile(null);
              clear();
            }}
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined />
            </p>
            <p className="ant-upload-text">Clique ou arraste o PDF da fatura aqui</p>
          </Upload.Dragger>
        </div>
      </Card>

      {rows?.length === 0 && <Empty description="Nenhum gasto encontrado nessa fatura" />}
      {rows && rows.length > 0 && (
        <>
          <div className="import-summary">
            <Typography.Text strong>
              {rows.length} {rows.length === 1 ? "gasto" : "gastos"} na fatura,{" "}
              {formatMoney(total(rows))}.
            </Typography.Text>{" "}
            {launched.length === 0
              ? "Nenhum parece já estar lançado."
              : launched.length === 1
                ? `1 já está lançado (${formatMoney(total(launched))}) e veio desmarcado.`
                : `${launched.length} já estão lançados (${formatMoney(total(launched))}) e vieram desmarcados.`}
            <div className="page-header__subtitle">
              Categoria e limite vêm da última compra parecida: confira e troque o que precisar.
              Pagamentos da fatura já ficaram de fora.
            </div>
          </div>
          <Table<InvoiceRow>
            size="small"
            rowKey={(row) => rows.indexOf(row)}
            dataSource={rows}
            pagination={false}
            scroll={{ x: 900 }}
            rowSelection={{
              selectedRowKeys: selectedKeys,
              onChange: setSelectedKeys,
              getCheckboxProps: (row) => ({ "aria-label": `Importar ${row.description}` }),
            }}
            columns={[
              {
                title: "Data",
                dataIndex: "date",
                width: 110,
                render: (date: string) => dayjs(date).format("DD/MM/YYYY"),
              },
              {
                title: "Descrição",
                render: (_, row) => (
                  <div>
                    {row.description}{" "}
                    {row.already_launched && <Tag variant="filled">já lançada</Tag>}
                    <div className="muted" style={{ fontSize: 12 }}>
                      {row.already_launched
                        ? `${row.already_launched.note || "Sem nota"} · ${dayjs(row.already_launched.date).format("DD/MM/YYYY")} · ${accountName(row.already_launched.account_id)}`
                        : row.similar_to && `como “${row.similar_to}”`}
                    </div>
                  </div>
                ),
              },
              {
                title: "Categoria",
                width: 250,
                render: (_, row, index) => (
                  <CategorySelect
                    aria-label={`Categoria de ${row.description}`}
                    placeholder="Sem categoria"
                    style={{ width: "100%" }}
                    value={row.category_id ?? undefined}
                    onChange={(id) =>
                      change(index, { category_id: id ?? null, subcategory_id: null })
                    }
                  />
                ),
              },
              ...(subcategories.length > 0
                ? [
                    {
                      title: "Subcategoria",
                      width: 190,
                      render: (_: unknown, row: InvoiceRow, index: number) => {
                        const own = subcategories.filter((s) => s.category_id === row.category_id);
                        return own.length === 0 ? (
                          <span className="muted">—</span>
                        ) : (
                          <Select
                            allowClear
                            aria-label={`Subcategoria de ${row.description}`}
                            placeholder="Nenhuma"
                            style={{ width: "100%" }}
                            value={row.subcategory_id ?? undefined}
                            onChange={(id) => change(index, { subcategory_id: id ?? null })}
                            options={own.map((s) => ({ value: s.id, label: s.name }))}
                          />
                        );
                      },
                    },
                  ]
                : []),
              ...(accountLimits.length > 0
                ? [
                    {
                      title: "Limite",
                      width: 190,
                      render: (_: unknown, row: InvoiceRow, index: number) => (
                        <Select
                          allowClear
                          aria-label={`Limite de ${row.description}`}
                          placeholder="Não conta"
                          style={{ width: "100%" }}
                          value={limitOf(row) ?? undefined}
                          onChange={(id) => change(index, { limit_id: id ?? null })}
                          options={accountLimits.map((l) => ({ value: l.id, label: l.name }))}
                        />
                      ),
                    },
                  ]
                : []),
              {
                title: "Valor",
                dataIndex: "amount",
                width: 130,
                align: "right",
                render: (amount: string) => <span className="num">{formatMoney(amount)}</span>,
              },
            ]}
          />
          <div className="import-footer">
            <Typography.Text strong>
              {selected.length} de {rows.length} selecionadas, {formatMoney(total(selected))}
            </Typography.Text>
            <Button
              type="primary"
              disabled={selectedKeys.length === 0 || !accountId}
              loading={confirmMutation.isPending}
              onClick={() => confirmMutation.mutate()}
            >
              Importar {selected.length} em {accountId ? accountName(accountId) : "…"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
