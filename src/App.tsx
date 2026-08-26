import { Layout, Menu, Typography } from "antd";
import {
  BankOutlined,
  CreditCardOutlined,
  DashboardOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import { DashboardPage } from "./pages/DashboardPage";
import { AccountsPage } from "./pages/AccountsPage";
import { RecordsPage } from "./pages/RecordsPage";
import { InstallmentsPage } from "./pages/InstallmentsPage";

const NAV_ITEMS = [
  { key: "/", icon: <DashboardOutlined />, label: <Link to="/">Dashboard</Link> },
  { key: "/accounts", icon: <BankOutlined />, label: <Link to="/accounts">Contas</Link> },
  { key: "/records", icon: <UnorderedListOutlined />, label: <Link to="/records">Records</Link> },
  {
    key: "/installments",
    icon: <CreditCardOutlined />,
    label: <Link to="/installments">Parcelamentos</Link>,
  },
];

function App() {
  const location = useLocation();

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
        <Layout.Content style={{ margin: 24 }}>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/accounts" element={<AccountsPage />} />
            <Route path="/records" element={<RecordsPage />} />
            <Route path="/installments" element={<InstallmentsPage />} />
          </Routes>
        </Layout.Content>
      </Layout>
    </Layout>
  );
}

export default App;
