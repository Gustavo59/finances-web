import { Tag, Tooltip } from "antd";
import type { Recovery } from "../api/types";
import { formatMonth } from "../utils/budgets";

/** Short text for a table cell: "fev/27", "—" when it stays positive, "sem previsão". */
export function recoveryText(recovery: Recovery): string {
  if (recovery.status === "positive") return "—";
  if (recovery.status === "never") return "sem previsão";
  return formatMonth(recovery.month!);
}

/** When a negative balance (or balance with debt) gets back to >= 0 for good. */
export function RecoveryTag({ recovery, label }: { recovery: Recovery; label: string }) {
  if (recovery.status === "positive") return null;
  if (recovery.status === "never") {
    return (
      <Tooltip title="Sem verba mensal para cobrir: defina uma verba ou lance uma receita.">
        <Tag bordered={false}>{label}: sem previsão</Tag>
      </Tooltip>
    );
  }
  return (
    <Tag bordered={false}>
      {label}: {formatMonth(recovery.month!)}
    </Tag>
  );
}
