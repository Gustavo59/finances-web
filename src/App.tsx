import { useState } from "react";
import { Button, Layout, Menu } from "antd";
import {
  BankOutlined,
  CreditCardOutlined,
  DashboardOutlined,
  PlusOutlined,
  FundProjectionScreenOutlined,
  HistoryOutlined,
  AimOutlined,
  RetweetOutlined,
  SwapOutlined,
  TagsOutlined,
  UnorderedListOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import { DashboardPage } from "./pages/DashboardPage";
import { AccountsPage } from "./pages/AccountsPage";
import { TransactionsPage } from "./pages/TransactionsPage";
import { InstallmentsPage } from "./pages/InstallmentsPage";
import { ImportInvoicePage } from "./pages/ImportInvoicePage";
import { CategoriesPage } from "./pages/CategoriesPage";
import { RecurringPage } from "./pages/RecurringPage";
import { GoalsPage } from "./pages/GoalsPage";
import { FuturePage } from "./pages/FuturePage";
import { HistoryPage } from "./pages/HistoryPage";
import { AddTransactionModal } from "./components/AddTransactionModal";
import { TransferModal } from "./components/TransferModal";
import { PeriodSelector, type Period } from "./components/PeriodSelector";

const NAV_ITEMS = [
  { key: "/", icon: <DashboardOutlined />, label: <Link to="/">Dashboard</Link> },
  { key: "/accounts", icon: <BankOutlined />, label: <Link to="/accounts">Contas</Link> },
  {
    key: "/transactions",
    icon: <UnorderedListOutlined />,
    label: <Link to="/transactions">Transações</Link>,
  },
  {
    key: "/installments",
    icon: <CreditCardOutlined />,
    label: <Link to="/installments">Parcelamentos</Link>,
  },
  {
    key: "/future",
    icon: <FundProjectionScreenOutlined />,
    label: <Link to="/future">Futuro</Link>,
  },
  { key: "/goals", icon: <AimOutlined />, label: <Link to="/goals">Metas</Link> },
  {
    key: "/recurring",
    icon: <RetweetOutlined />,
    label: <Link to="/recurring">Contas recorrentes</Link>,
  },
  {
    key: "/import-invoice",
    icon: <UploadOutlined />,
    label: <Link to="/import-invoice">Importar fatura</Link>,
  },
  { key: "/history", icon: <HistoryOutlined />, label: <Link to="/history">Histórico</Link> },
  { key: "/categories", icon: <TagsOutlined />, label: <Link to="/categories">Categorias</Link> },
];

function App() {
  const location = useLocation();
  const [addTransactionOpen, setAddTransactionOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [period, setPeriod] = useState<Period>({ granularity: "months", anchor: dayjs() });
  const showPeriodSelector = location.pathname === "/" || location.pathname === "/transactions";
  // The pages carry their own titles; the bar keeps today in view.
  const todayLabel = dayjs()
    .format("dddd, D [de] MMMM")
    .replace(/^./, (c) => c.toUpperCase());

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Layout.Sider
        breakpoint="lg"
        collapsedWidth={0}
        width={232}
        style={{ position: "sticky", top: 0, height: "100vh" }}
      >
        <div className="app-brand">
          <div className="app-brand__logo">💰</div>
          <div>
            <div className="app-brand__name">Finances</div>
            <div className="app-brand__tagline">verbas, metas e parcelas</div>
          </div>
        </div>
        <Menu theme="dark" mode="inline" selectedKeys={[location.pathname]} items={NAV_ITEMS} />
      </Layout.Sider>
      <Layout>
        <Layout.Header
          className="app-header"
          style={{
            padding: "0 24px",
            lineHeight: "56px",
            display: "grid",
            gridTemplateColumns: "1fr auto 1fr",
            alignItems: "center",
          }}
        >
          <div className="app-header__title">{todayLabel}</div>
          <div style={{ justifySelf: "center" }}>
            {showPeriodSelector && <PeriodSelector period={period} onChange={setPeriod} />}
          </div>
          <div style={{ justifySelf: "end", display: "flex", gap: 8 }}>
            <Button icon={<SwapOutlined />} onClick={() => setTransferOpen(true)}>
              Transferir
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setAddTransactionOpen(true)}
            >
              Transação
            </Button>
          </div>
        </Layout.Header>
        <Layout.Content style={{ margin: "16px 24px" }}>
          <Routes>
            <Route path="/" element={<DashboardPage period={period} />} />
            <Route path="/accounts" element={<AccountsPage />} />
            <Route path="/transactions" element={<TransactionsPage period={period} />} />
            <Route path="/installments" element={<InstallmentsPage />} />
            <Route path="/import-invoice" element={<ImportInvoicePage />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/recurring" element={<RecurringPage />} />
            <Route path="/goals" element={<GoalsPage />} />
            <Route path="/future" element={<FuturePage />} />
            <Route path="/history" element={<HistoryPage />} />
          </Routes>
        </Layout.Content>
      </Layout>
      <AddTransactionModal open={addTransactionOpen} onClose={() => setAddTransactionOpen(false)} />
      <TransferModal open={transferOpen} onClose={() => setTransferOpen(false)} />
    </Layout>
  );
}

export default App;
