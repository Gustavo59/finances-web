import { useState } from "react";
import { Button, Layout, Menu, Typography } from "antd";
import {
  BankOutlined,
  CreditCardOutlined,
  DashboardOutlined,
  PlusOutlined,
  TagsOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import { DashboardPage } from "./pages/DashboardPage";
import { AccountsPage } from "./pages/AccountsPage";
import { RecordsPage } from "./pages/RecordsPage";
import { InstallmentsPage } from "./pages/InstallmentsPage";
import { CategoriesPage } from "./pages/CategoriesPage";
import { AddRecordModal } from "./components/AddRecordModal";
import { PeriodSelector, type Period } from "./components/PeriodSelector";

const NAV_ITEMS = [
  { key: "/", icon: <DashboardOutlined />, label: <Link to="/">Dashboard</Link> },
  { key: "/accounts", icon: <BankOutlined />, label: <Link to="/accounts">Contas</Link> },
  { key: "/records", icon: <UnorderedListOutlined />, label: <Link to="/records">Records</Link> },
  {
    key: "/installments",
    icon: <CreditCardOutlined />,
    label: <Link to="/installments">Parcelamentos</Link>,
  },
  { key: "/categories", icon: <TagsOutlined />, label: <Link to="/categories">Categorias</Link> },
];

function App() {
  const location = useLocation();
  const [addRecordOpen, setAddRecordOpen] = useState(false);
  const [period, setPeriod] = useState<Period>({ granularity: "months", anchor: dayjs() });
  const showPeriodSelector = location.pathname === "/" || location.pathname === "/records";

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
            display: "grid",
            gridTemplateColumns: "1fr auto 1fr",
            alignItems: "center",
          }}
        >
          <div />
          <div style={{ justifySelf: "center" }}>
            {showPeriodSelector && <PeriodSelector period={period} onChange={setPeriod} />}
          </div>
          <div style={{ justifySelf: "end" }}>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddRecordOpen(true)}>
              Record
            </Button>
          </div>
        </Layout.Header>
        <Layout.Content style={{ margin: 24 }}>
          <Routes>
            <Route path="/" element={<DashboardPage period={period} />} />
            <Route path="/accounts" element={<AccountsPage />} />
            <Route path="/records" element={<RecordsPage period={period} />} />
            <Route path="/installments" element={<InstallmentsPage />} />
            <Route path="/categories" element={<CategoriesPage />} />
          </Routes>
        </Layout.Content>
      </Layout>
      <AddRecordModal open={addRecordOpen} onClose={() => setAddRecordOpen(false)} />
    </Layout>
  );
}

export default App;
