import { useState } from "react";
import { Button, Layout, Menu, Typography } from "antd";
import {
  BankOutlined,
  CreditCardOutlined,
  DashboardOutlined,
  PlusOutlined,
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
  { key: "/categories", icon: <TagsOutlined />, label: <Link to="/categories">Categorias</Link> },
];

function App() {
  const location = useLocation();
  const [addTransactionOpen, setAddTransactionOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [period, setPeriod] = useState<Period>({ granularity: "months", anchor: dayjs() });
  const showPeriodSelector = location.pathname === "/" || location.pathname === "/transactions";

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Layout.Sider breakpoint="lg" collapsedWidth={0}>
        <div style={{ padding: 16 }}>
          <Typography.Title level={4} style={{ color: "white", margin: 0 }}>
            Finances
          </Typography.Title>
        </div>
        <Menu theme="dark" mode="inline" selectedKeys={[location.pathname]} items={NAV_ITEMS} />
      </Layout.Sider>
      <Layout>
        <Layout.Header
          style={{
            background: "#fff",
            borderBottom: "1px solid #f0f0f0",
            padding: "0 24px",
            height: 44,
            lineHeight: "44px",
            display: "grid",
            gridTemplateColumns: "1fr auto 1fr",
            alignItems: "center",
          }}
        >
          <div />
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
        <Layout.Content style={{ margin: "8px 24px" }}>
          <Routes>
            <Route path="/" element={<DashboardPage period={period} />} />
            <Route path="/accounts" element={<AccountsPage />} />
            <Route path="/transactions" element={<TransactionsPage period={period} />} />
            <Route path="/installments" element={<InstallmentsPage />} />
            <Route path="/import-invoice" element={<ImportInvoicePage />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/recurring" element={<RecurringPage />} />
            <Route path="/goals" element={<GoalsPage />} />
          </Routes>
        </Layout.Content>
      </Layout>
      <AddTransactionModal open={addTransactionOpen} onClose={() => setAddTransactionOpen(false)} />
      <TransferModal open={transferOpen} onClose={() => setTransferOpen(false)} />
    </Layout>
  );
}

export default App;
