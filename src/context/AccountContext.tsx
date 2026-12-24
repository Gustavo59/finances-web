import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { accountsApi } from "../api/accounts";
import type { Account } from "../api/types";

interface AccountContextValue {
  /** The verbas (budgets in reais) — what every budget page works with. */
  accounts: Account[];
  /** Money kept apart, in any currency (Revolut, Nomad). */
  wallets: Account[];
  /** Both: where a transaction or transfer can happen. */
  allAccounts: Account[];
  isLoading: boolean;
  selectedAccountId: string | null;
  setSelectedAccountId: (id: string) => void;
}

const AccountContext = createContext<AccountContextValue | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const { data: allAccounts = [], isLoading } = useQuery({
    queryKey: ["accounts"],
    queryFn: accountsApi.list,
  });
  const accounts = useMemo(() => allAccounts.filter((a) => a.kind !== "wallet"), [allAccounts]);
  const wallets = useMemo(() => allAccounts.filter((a) => a.kind === "wallet"), [allAccounts]);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);

  useEffect(() => {
    // None chosen yet, or the chosen one was deleted.
    if (accounts.length > 0 && !accounts.some((a) => a.id === selectedAccountId)) {
      setSelectedAccountId(accounts[0].id);
    }
  }, [accounts, selectedAccountId]);

  const value = useMemo(
    () => ({ accounts, wallets, allAccounts, isLoading, selectedAccountId, setSelectedAccountId }),
    [accounts, wallets, allAccounts, isLoading, selectedAccountId],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccounts() {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error("useAccounts must be used within AccountProvider");
  return ctx;
}
