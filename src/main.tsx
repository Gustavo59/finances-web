import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider, type ThemeConfig } from "antd";
import ptBR from "antd/locale/pt_BR";
import dayjs from "dayjs";
import "dayjs/locale/pt-br";
import App from "./App";
import { AccountProvider } from "./context/AccountContext";
import "./index.css";

// antd's locale prop only covers antd's own components (DatePicker, etc.) —
// dayjs.format() calls elsewhere (e.g. PeriodSelector's month/year labels)
// need dayjs's own locale set globally too, or they render in English.
dayjs.locale("pt-br");

const queryClient = new QueryClient();

// One calm look for every page: neutral surfaces, rounder cards, a dark
// sidebar whose selected item is a subtle highlight (not a blue block); blue
// stays for primary buttons only.
const theme: ThemeConfig = {
  token: {
    colorPrimary: "#1677ff",
    borderRadius: 10,
    colorBgLayout: "#f4f6fb",
    fontFamily:
      'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif',
  },
  components: {
    Layout: { siderBg: "#0b1220", headerBg: "#ffffff", headerHeight: 56 },
    Menu: {
      darkItemBg: "#0b1220",
      darkSubMenuItemBg: "#0b1220",
      darkItemSelectedBg: "rgba(255, 255, 255, 0.1)",
      itemBorderRadius: 8,
      itemMarginInline: 10,
    },
    Card: { headerFontSize: 14, headerHeightSM: 40 },
  },
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ConfigProvider locale={ptBR} theme={theme}>
        <AccountProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </AccountProvider>
      </ConfigProvider>
    </QueryClientProvider>
  </StrictMode>,
);
