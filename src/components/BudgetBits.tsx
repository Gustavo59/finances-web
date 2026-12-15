import { Tag, Tooltip } from "antd";
import type { Recovery } from "../api/types";
import { formatMonth } from "../utils/budgets";

/** When a negative balance (or balance with debt) gets back to >= 0 for good. */
export function RecoveryTag({ recovery, label }: { recovery: Recovery; label: string }) {
  if (recovery.status === "positive") return null;
  if (recovery.status === "never") {
    return (
      <Tooltip title="Sem verba mensal para cobrir: defina uma verba ou lance uma receita.">
        <Tag color="red">{label}: sem previsão</Tag>
      </Tooltip>
    );
  }
  return (
    <Tag color="orange">
      {label}: {formatMonth(recovery.month!)}
    </Tag>
  );
}
