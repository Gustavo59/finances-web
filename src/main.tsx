import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider } from "antd";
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

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ConfigProvider locale={ptBR}>
        <AccountProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </AccountProvider>
      </ConfigProvider>
    </QueryClientProvider>
  </StrictMode>,
);
