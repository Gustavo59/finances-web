import { lazy, Suspense, useEffect, useState } from "react";
import { Button, Layout, Menu, Spin } from "antd";
import {
  BankOutlined,
  CreditCardOutlined,
  DashboardOutlined,
  PlusOutlined,
  FundProjectionScreenOutlined,
  AimOutlined,
  CompassOutlined,
  RetweetOutlined,
  SwapOutlined,
  SettingOutlined,
  TagsOutlined,
  UnorderedListOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { Link, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { PeriodSelector, type Period } from "./components/PeriodSelector";
import { useAccounts } from "./context/AccountContext";
import { SEARCH_ID, type TransactionsLink } from "./utils/links";
import { capitalize } from "./utils/text";

// Each page is its own chunk, loaded when it is first opened.
const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage })),
);
const AccountsPage = lazy(() =>
  import("./pages/AccountsPage").then((m) => ({ default: m.AccountsPage })),
);
const TransactionsPage = lazy(() =>
  import("./pages/TransactionsPage").then((m) => ({ default: m.TransactionsPage })),
);
const InstallmentsPage = lazy(() =>
  import("./pages/InstallmentsPage").then((m) => ({ default: m.InstallmentsPage })),
);
const ImportInvoicePage = lazy(() =>
  import("./pages/ImportInvoicePage").then((m) => ({ default: m.ImportInvoicePage })),
);
const CategoriesPage = lazy(() =>
  import("./pages/CategoriesPage").then((m) => ({ default: m.CategoriesPage })),
);
const RecurringPage = lazy(() =>
  import("./pages/RecurringPage").then((m) => ({ default: m.RecurringPage })),
);
const GoalsPage = lazy(() => import("./pages/GoalsPage").then((m) => ({ default: m.GoalsPage })));
const FuturePage = lazy(() =>
  import("./pages/FuturePage").then((m) => ({ default: m.FuturePage })),
);
const SettingsPage = lazy(() =>
  import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);
const TripsPage = lazy(() => import("./pages/TripsPage").then((m) => ({ default: m.TripsPage })));
// Loaded right after the shell, so opening them still finds their lists ready.
const AddTransactionModal = lazy(() =>
  import("./components/AddTransactionModal").then((m) => ({ default: m.AddTransactionModal })),
);
const TransferModal = lazy(() =>
  import("./components/TransferModal").then((m) => ({ default: m.TransferModal })),
);

const NAV_ITEMS = [
  { key: "/", icon: <DashboardOutlined />, label: <Link to="/">Início</Link> },
  { key: "/accounts", icon: <BankOutlined />, label: <Link to="/accounts">Verbas</Link> },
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
  { key: "/trips", icon: <CompassOutlined />, label: <Link to="/trips">Viagens</Link> },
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
  { key: "/settings", icon: <SettingOutlined />, label: <Link to="/settings">Configurações</Link> },
];

function App() {
  const location = useLocation();
  const { isLoading } = useAccounts();
  const [addTransactionOpen, setAddTransactionOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  // A link to a month's transactions brings the period along.
  const linkedMonth = (location.state as TransactionsLink | null)?.month;
  const monthPeriod = (month?: string): Period => ({
    granularity: "months",
    anchor: month ? dayjs(`${month}-01`) : dayjs(),
  });
  const [period, setPeriod] = useState<Period>(() => monthPeriod(linkedMonth));
  const [followed, setFollowed] = useState(location.key);
  if (location.key !== followed) {
    setFollowed(location.key);
    if (linkedMonth) setPeriod(monthPeriod(linkedMonth));
  }
  const navigate = useNavigate();
  // N: new transaction, T: transfer, "/": search. Not while typing, nor with something open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented) return;
      if (target.isContentEditable || target.closest("input, textarea, [role=dialog]")) return;
      if (document.querySelector(".ant-modal-wrap:not([style*='display: none'])")) return;
      const key = e.key.toLowerCase();
      if (key === "n") setAddTransactionOpen(true);
      else if (key === "t") setTransferOpen(true);
      else if (key === "/") {
        const search = document.getElementById(SEARCH_ID);
        if (search) search.focus();
        else navigate("/transactions", { state: { search: true } satisfies TransactionsLink });
      } else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [navigate]);
  const showPeriodSelector = location.pathname === "/" || location.pathname === "/transactions";
  // The pages carry their own titles; the bar keeps today in view.
  const todayLabel = capitalize(dayjs().format("dddd, D [de] MMMM"));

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
        <Layout.Header className="app-header">
          <div className="app-header__title">{todayLabel}</div>
          <div className="app-header__period">
            {showPeriodSelector && <PeriodSelector period={period} onChange={setPeriod} />}
          </div>
          <div className="app-header__actions">
            <Button icon={<SwapOutlined />} title="Atalho: T" onClick={() => setTransferOpen(true)}>
              Transferir
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              title="Atalho: N"
              onClick={() => setAddTransactionOpen(true)}
            >
              Transação
            </Button>
          </div>
        </Layout.Header>
        <Layout.Content style={{ margin: "16px 24px" }}>
          <Suspense fallback={<Spin className="page-loading" />}>
            <ErrorBoundary key={location.pathname}>
              {/* Every page starts from the accounts: without them it would flash "create one". */}
              {isLoading ? (
                <Spin className="page-loading" />
              ) : (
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
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/trips" element={<TripsPage />} />
                </Routes>
              )}
            </ErrorBoundary>
          </Suspense>
        </Layout.Content>
      </Layout>
      <Suspense fallback={null}>
        <AddTransactionModal
          open={addTransactionOpen}
          onClose={() => setAddTransactionOpen(false)}
        />
        <TransferModal open={transferOpen} onClose={() => setTransferOpen(false)} />
      </Suspense>
    </Layout>
  );
}

export default App;
