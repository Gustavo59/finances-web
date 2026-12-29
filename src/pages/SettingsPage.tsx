import type { ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Segmented, Space, Spin, Switch, Tooltip } from "antd";
import { UndoOutlined } from "@ant-design/icons";
import { DEFAULT_LIMIT_WARNING, settingsApi } from "../api/settings";
import { ColorDot } from "../components/ColorDot";
import { PageHeader } from "../components/PageHeader";
import { useAccounts } from "../context/AccountContext";
import { useFutureAccounts } from "../hooks/useFutureAccounts";

const WARNINGS = [50, 60, 70, 80, 90];

function Row({ title, hint, children }: { title: ReactNode; hint?: string; children: ReactNode }) {
  return (
    <div className="setting-row">
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 500 }}>{title}</div>
        {hint && <div className="muted">{hint}</div>}
      </div>
      <div className="setting-control">{children}</div>
    </div>
  );
}

/** What the user can change about how the site and the app work; the same on both. */
export function SettingsPage() {
  const queryClient = useQueryClient();
  const { accounts } = useAccounts();
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: settingsApi.get });
  const save = useMutation({
    mutationFn: settingsApi.update,
    onSuccess: (saved) => queryClient.setQueryData(["settings"], saved),
  });
  const future = useFutureAccounts();
  const warning = settings?.limit_warning_percent;
  const options = warning && !WARNINGS.includes(warning) ? [...WARNINGS, warning] : WARNINGS;

  return (
    <div>
      <PageHeader title="Configurações" subtitle="Valem no site e no app." />
      <div className="settings-grid">
        <Card size="small" title="Limites">
          <Row
            title="Avisar que o limite está perto"
            hint="A partir de quanto do limite gasto ele muda de cor, no Início e em Verbas."
          >
            {warning == null ? (
              <Spin size="small" />
            ) : (
              <>
                {warning !== DEFAULT_LIMIT_WARNING && (
                  <Tooltip title={`Voltar ao padrão: ${DEFAULT_LIMIT_WARNING}%`}>
                    <Button
                      type="text"
                      icon={<UndoOutlined />}
                      aria-label={`Voltar ao padrão: ${DEFAULT_LIMIT_WARNING}%`}
                      onClick={() => save.mutate({ limit_warning_percent: DEFAULT_LIMIT_WARNING })}
                    />
                  </Tooltip>
                )}
                <Segmented
                  options={options.map((value) => ({ value, label: `${value}%` }))}
                  value={warning}
                  disabled={save.isPending}
                  onChange={(value) => save.mutate({ limit_warning_percent: Number(value) })}
                />
              </>
            )}
          </Row>
        </Card>
        <Card size="small" title="Verbas no Futuro">
          <div className="muted" style={{ marginBottom: 4 }}>
            Uma verba que sempre termina o mês zerada, como a das contas, não diz nada na projeção.
          </div>
          {accounts.map((a) => (
            <Row
              key={a.id}
              title={
                <Space size={8}>
                  <ColorDot color={a.color} />
                  {a.name}
                </Space>
              }
            >
              <Switch
                aria-label={`Mostrar ${a.name} no Futuro`}
                checked={a.in_future}
                onChange={(in_future) => future.mutate([{ id: a.id, in_future }])}
              />
            </Row>
          ))}
        </Card>
      </div>
    </div>
  );
}
