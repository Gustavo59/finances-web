import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider, type ThemeConfig } from "antd";
import ptBR from "antd/locale/pt_BR";
import dayjs from "dayjs";
import "dayjs/locale/pt-br";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { AccountProvider } from "./context/AccountContext";
import { queryClient } from "./queryClient";
import "./index.css";

// antd's locale prop only covers antd's own components (DatePicker, etc.) —
// dayjs.format() calls elsewhere (e.g. PeriodSelector's month/year labels)
// need dayjs's own locale set globally too, or they render in English.
dayjs.locale("pt-br");

// A tab opened before a deploy asks for chunks that no longer exist: reload to
// get the new ones, once (a second failure right after shows the ErrorBoundary).
window.addEventListener("vite:preloadError", () => {
  const last = Number(sessionStorage.getItem("chunk-reload") ?? 0);
  if (Date.now() - last < 10_000) return;
  sessionStorage.setItem("chunk-reload", String(Date.now()));
  window.location.reload();
});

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
        <ErrorBoundary>
          <AccountProvider>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </AccountProvider>
        </ErrorBoundary>
      </ConfigProvider>
    </QueryClientProvider>
  </StrictMode>,
);
