import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Empty,
  Input,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Table,
  Typography,
  Upload,
  message,
} from "antd";
import { DeleteOutlined, InboxOutlined, UploadOutlined } from "@ant-design/icons";
import { Column } from "@ant-design/plots";
import dayjs from "dayjs";
import { historyApi } from "../api/history";
import type { HistoryEntry, ParsedHistoryEntry } from "../api/types";
import { PageHeader } from "../components/PageHeader";
import { formatMoney, formatMoneyCompact } from "../components/Money";
import { useAccounts } from "../context/AccountContext";

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Past records brought from other apps and old invoices, for reference only:
 * nothing here is read by balances, budgets or projections (the API keeps
 * them in their own table). Everything shown is summed here from the entries. */
export function HistoryPage() {
  const entriesQuery = useQuery({ queryKey: ["history", "entries"], queryFn: historyApi.entries });
  const importsQuery = useQuery({ queryKey: ["history", "imports"], queryFn: historyApi.imports });
  const entries = useMemo(() => entriesQuery.data ?? [], [entriesQuery.data]);

  const years = useMemo(
    () => [...new Set(entries.map((e) => e.date.slice(0, 4)))].sort().reverse(),
    [entries],
  );
  const [pickedYear, setYear] = useState<string | null>(null);
  const year = pickedYear && years.includes(pickedYear) ? pickedYear : years[0];
  const [month, setMonth] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const ofYear = entries.filter((e) => e.date.startsWith(year ?? "-"));
  const shown =
    month === null ? ofYear : ofYear.filter((e) => Number(e.date.slice(5, 7)) === month + 1);
  const income = shown
    .filter((e) => Number(e.amount) > 0)
    .reduce((t, e) => t + Number(e.amount), 0);
  const spent = shown.filter((e) => Number(e.amount) < 0).reduce((t, e) => t - Number(e.amount), 0);

  const monthly = MONTHS.map((label, i) => ({
    month: label,
    index: i,
    tone: month === null || month === i ? "on" : "off",
    spent: ofYear
      .filter((e) => Number(e.date.slice(5, 7)) === i + 1 && Number(e.amount) < 0)
      .reduce((t, e) => t - Number(e.amount), 0),
  }));

  const byCategory = (() => {
    const totals = new Map<string, number>();
    for (const e of shown) {
      if (Number(e.amount) >= 0) continue;
      const key = e.category ?? "Sem categoria";
      totals.set(key, (totals.get(key) ?? 0) - Number(e.amount));
    }
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  })();
  const topCategory = byCategory[0]?.[1] ?? 1;

  const accountsFilter = [...new Set(shown.map((e) => e.account))].map((a) => ({
    text: a,
    value: a,
  }));
  const categoriesFilter = [...new Set(shown.map((e) => e.category ?? "Sem categoria"))]
    .sort()
    .map((c) => ({ text: c, value: c }));

  const period = month === null ? year : `${MONTHS[month]}/${year}`;

  return (
    <div>
      <PageHeader
        title="Histórico"
        subtitle="Registros antigos, só para consulta — não entram em saldos, verbas, dívidas nem projeções."
        actions={
          <>
            {years.length > 1 && (
              <Segmented
                options={years}
                value={year}
                onChange={(v) => {
                  setYear(v as string);
                  setMonth(null);
                }}
              />
            )}
            <Button type="primary" icon={<UploadOutlined />} onClick={() => setImportOpen(true)}>
              Importar
            </Button>
          </>
        }
      />

      {entries.length === 0 && !entriesQuery.isLoading ? (
        <Card>
          <Empty description="Nenhum histórico ainda. Importe um export do Wallet ou uma fatura antiga." />
        </Card>
      ) : (
        <>
          <div className="history-stats">
            <Card size="small">
              <div className="history-stat__label">Entradas · {period}</div>
              <div className="history-stat__value num" style={{ color: "#16a34a" }}>
                {formatMoney(income)}
              </div>
            </Card>
            <Card size="small">
              <div className="history-stat__label">Saídas · {period}</div>
              <div className="history-stat__value num">{formatMoney(spent)}</div>
            </Card>
            <Card size="small">
              <div className="history-stat__label">Resultado · {period}</div>
              <div
                className="history-stat__value num"
                style={income - spent < 0 ? { color: "#dc2626" } : undefined}
              >
                {formatMoney(income - spent)}
              </div>
            </Card>
          </div>

          <div className="future-top">
            <Card
              title="Saídas por mês"
              size="small"
              extra={
                month !== null && (
                  <Button size="small" type="link" onClick={() => setMonth(null)}>
                    Ver o ano todo
                  </Button>
                )
              }
            >
              <div style={{ height: 260 }}>
                <Column
                  data={monthly}
                  xField="month"
                  yField="spent"
                  colorField="tone"
                  scale={{ color: { domain: ["on", "off"], range: ["#475569", "#cbd5e1"] } }}
                  legend={false}
                  autoFit
                  style={{
                    radiusTopLeft: 3,
                    radiusTopRight: 3,
                  }}
                  axis={{
                    y: {
                      labelFormatter: (v: number) => formatMoneyCompact(v),
                      grid: true,
                      gridLineDash: [3, 3],
                    },
                    x: { line: false, tick: false },
                  }}
                  tooltip={{
                    items: [
                      {
                        channel: "y",
                        name: "Saídas",
                        valueFormatter: (v: number) => formatMoney(v),
                      },
                    ],
                  }}
                  onReady={({ chart }) => {
                    chart.on("element:click", (ev: { data?: { data?: { index: number } } }) => {
                      const index = ev.data?.data?.index;
                      if (index !== undefined) setMonth((m) => (m === index ? null : index));
                    });
                  }}
                />
              </div>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Clique num mês para ver só ele.
              </Typography.Text>
            </Card>

            <Card title={`Saídas por categoria · ${period}`} size="small">
              {byCategory.length === 0 ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Sem saídas" />
              ) : (
                <div className="history-categories">
                  {byCategory.map(([name, total]) => (
                    <div key={name} className="history-category">
                      <div className="history-category__row">
                        <span>{name}</span>
                        <span className="num">{formatMoney(total)}</span>
                      </div>
                      <div className="history-category__bar">
                        <div style={{ width: `${(total / topCategory) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <Card
            title={`Lançamentos · ${period}`}
            size="small"
            style={{ marginBottom: 12 }}
            styles={{ body: { padding: 0 } }}
          >
            <Table<HistoryEntry>
              rowKey="id"
              size="small"
              dataSource={shown}
              loading={entriesQuery.isLoading}
              pagination={{ pageSize: 50, showSizeChanger: false, hideOnSinglePage: true }}
              columns={[
                {
                  title: "Data",
                  dataIndex: "date",
                  width: 110,
                  render: (d: string) => dayjs(d).format("DD/MM/YYYY"),
                },
                {
                  title: "Conta",
                  dataIndex: "account",
                  width: 120,
                  filters: accountsFilter,
                  onFilter: (v, e) => e.account === v,
                },
                {
                  title: "Categoria",
                  dataIndex: "category",
                  filters: categoriesFilter,
                  onFilter: (v, e) => (e.category ?? "Sem categoria") === v,
                  render: (c: string | null) =>
                    c ?? <Typography.Text type="secondary">Sem categoria</Typography.Text>,
                },
                {
                  title: "Descrição",
                  dataIndex: "description",
                  render: (d: string | null) => d ?? "",
                },
                {
                  title: "Valor",
                  dataIndex: "amount",
                  align: "right",
                  width: 140,
                  sorter: (a, b) => Number(a.amount) - Number(b.amount),
                  render: (v: string) => (
                    <span className="num" style={Number(v) > 0 ? { color: "#16a34a" } : undefined}>
                      {Number(v) > 0 ? "+" : ""}
                      {formatMoney(v)}
                    </span>
                  ),
                },
              ]}
            />
          </Card>
        </>
      )}

      <Card title="Importações" size="small">
        {(importsQuery.data ?? []).length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nenhuma importação" />
        ) : (
          <ImportsList />
        )}
      </Card>

      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
}

function ImportsList() {
  const queryClient = useQueryClient();
  const importsQuery = useQuery({ queryKey: ["history", "imports"], queryFn: historyApi.imports });
  const remove = useMutation({
    mutationFn: historyApi.removeImport,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["history"] });
      message.success("Importação removida.");
    },
  });
  return (
    <div>
      {(importsQuery.data ?? []).map((item) => (
        <div key={item.id} className="history-import">
          <div>
            <div style={{ fontWeight: 600 }}>{item.label}</div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {item.count} lançamentos
              {item.first_date &&
                ` · ${dayjs(item.first_date).format("DD/MM/YYYY")} a ${dayjs(item.last_date).format("DD/MM/YYYY")}`}
              {item.file_name && ` · ${item.file_name}`}
            </Typography.Text>
          </div>
          <Popconfirm
            title="Remover essa importação?"
            description="Os lançamentos dela saem do histórico. Dá para importar de novo depois."
            okText="Remover"
            cancelText="Cancelar"
            onConfirm={() => remove.mutate(item.id)}
          >
            <Button type="text" icon={<DeleteOutlined />} aria-label="Remover importação" />
          </Popconfirm>
        </div>
      ))}
    </div>
  );
}

function ImportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { accounts } = useAccounts();
  const sourcesQuery = useQuery({ queryKey: ["history", "sources"], queryFn: historyApi.sources });
  const [source, setSource] = useState("wallet");
  const [account, setAccount] = useState<string | undefined>(undefined);
  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState("");
  const [preview, setPreview] = useState<{
    entries: ParsedHistoryEntry[];
    warnings: string[];
  } | null>(null);

  const reset = () => {
    setFile(null);
    setPreview(null);
    setLabel("");
  };
  const close = () => {
    reset();
    onClose();
  };

  const parse = useMutation({
    mutationFn: () => historyApi.parse(file!, source, account),
    onSuccess: (data) => {
      setPreview(data);
      const years = [...new Set(data.entries.map((e) => e.date.slice(0, 4)))].sort();
      const name = source === "wallet" ? "Wallet" : (sourcesQuery.data?.[source] ?? source);
      setLabel(
        `${name} ${years.length > 1 ? `${years[0]}–${years.at(-1)}` : (years[0] ?? "")}`.trim(),
      );
    },
    onError: () => message.error("Não foi possível ler esse arquivo."),
  });
  const save = useMutation({
    mutationFn: () =>
      historyApi.createImport({ source, label, file_name: file?.name, entries: preview!.entries }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["history"] });
      message.success(`${created.count} lançamentos salvos no histórico.`);
      close();
    },
    onError: () => message.error("Não foi possível salvar o histórico."),
  });

  const total = (preview?.entries ?? []).reduce((t, e) => t + Number(e.amount), 0);
  const dates = (preview?.entries ?? []).map((e) => e.date).sort();
  const isInvoice = source !== "wallet";

  return (
    <Modal
      title="Importar histórico"
      open={open}
      onCancel={close}
      width={640}
      footer={
        preview ? (
          <Space>
            <Button onClick={reset}>Outro arquivo</Button>
            <Button
              type="primary"
              loading={save.isPending}
              disabled={preview.entries.length === 0 || !label.trim()}
              onClick={() => save.mutate()}
            >
              Salvar {preview.entries.length} lançamentos
            </Button>
          </Space>
        ) : (
          <Button
            type="primary"
            loading={parse.isPending}
            disabled={!file || (isInvoice && !account)}
            onClick={() => parse.mutate()}
          >
            Ler arquivo
          </Button>
        )
      }
    >
      {!preview ? (
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <Typography.Text type="secondary">
            Fica só no histórico: não muda saldo, verba, dívida nem projeção.
          </Typography.Text>
          <div>
            <Typography.Text strong>De onde vem</Typography.Text>
            <Select
              style={{ width: "100%", marginTop: 4 }}
              value={source}
              onChange={setSource}
              options={Object.entries(sourcesQuery.data ?? { wallet: "Wallet (BudgetBakers)" }).map(
                ([value, text]) => ({ value, label: text }),
              )}
            />
          </div>
          {isInvoice && (
            <div>
              <Typography.Text strong>Conta dos gastos</Typography.Text>
              <Select
                style={{ width: "100%", marginTop: 4 }}
                value={account}
                onChange={setAccount}
                placeholder="Escolha a conta"
                options={accounts.map((a) => ({ value: a.name, label: a.name }))}
              />
            </div>
          )}
          <Upload.Dragger
            accept="application/pdf"
            maxCount={1}
            beforeUpload={(f) => {
              setFile(f);
              return false;
            }}
            onRemove={() => setFile(null)}
            fileList={file ? [{ uid: "1", name: file.name, status: "done" }] : []}
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined />
            </p>
            <p className="ant-upload-text">
              {source === "wallet" ? "PDF da lista de Records do Wallet" : "PDF da fatura"}
            </p>
          </Upload.Dragger>
        </Space>
      ) : (
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <Typography.Text>
            <b>{preview.entries.length}</b> lançamentos
            {dates.length > 0 &&
              ` de ${dayjs(dates[0]).format("DD/MM/YYYY")} a ${dayjs(dates.at(-1)).format("DD/MM/YYYY")}`}{" "}
            · resultado <span className="num">{formatMoney(total)}</span>
          </Typography.Text>
          {preview.warnings.length === 0 ? (
            source === "wallet" && (
              <Alert
                type="success"
                showIcon
                message="Todos os dias batem com os totais do próprio Wallet."
              />
            )
          ) : (
            <Alert
              type="warning"
              showIcon
              title="Confira antes de salvar"
              description={
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {preview.warnings.slice(0, 8).map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                  {preview.warnings.length > 8 && <li>e mais {preview.warnings.length - 8}…</li>}
                </ul>
              }
            />
          )}
          <div>
            <Typography.Text strong>Nome da importação</Typography.Text>
            <Input
              style={{ marginTop: 4 }}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>
          <Table<ParsedHistoryEntry>
            size="small"
            rowKey={(_, i) => String(i)}
            dataSource={preview.entries}
            pagination={{ pageSize: 8, showSizeChanger: false, size: "small" }}
            columns={[
              { title: "Data", dataIndex: "date", render: (d: string) => dayjs(d).format("DD/MM") },
              { title: "Conta", dataIndex: "account" },
              { title: "Categoria", dataIndex: "category", render: (c: string | null) => c ?? "—" },
              {
                title: "Valor",
                dataIndex: "amount",
                align: "right",
                render: (v: string) => <span className="num">{formatMoney(v)}</span>,
              },
            ]}
          />
        </Space>
      )}
    </Modal>
  );
}
