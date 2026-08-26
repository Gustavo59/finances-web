import { Select, Tag } from "antd";
import { useAccounts } from "../context/AccountContext";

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
          <span>
            <Tag color={account.color} style={{ marginRight: 4 }}>
              &nbsp;
            </Tag>
            {account.name}
          </span>
        ),
      }))}
    />
  );
}
