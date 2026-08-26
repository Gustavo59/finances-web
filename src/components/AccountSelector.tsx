import { Select } from "antd";
import { useAccounts } from "../context/AccountContext";
import { ColorDot } from "./ColorDot";

export function AccountSelector() {
  const { accounts, selectedAccountId, setSelectedAccountId } = useAccounts();

  return (
    <Select
      style={{ minWidth: 200 }}
      placeholder="Selecione uma conta"
      value={selectedAccountId ?? undefined}
      onChange={setSelectedAccountId}
      options={accounts.map((account) => ({
        value: account.id,
        label: (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <ColorDot color={account.color} />
            {account.name}
          </span>
        ),
      }))}
    />
  );
}
