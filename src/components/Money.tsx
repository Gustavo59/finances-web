const formatter = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatMoney(value: string | number): string {
  return formatter.format(Number(value));
}

const compactFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** "R$ 1,5 mil" — for chart axes, where full amounts crowd the labels. */
export function formatMoneyCompact(value: string | number): string {
  return compactFormatter.format(Number(value));
}

/** `colorize`: red when negative, the text color otherwise (balances, totals).
 * `flow`: a transaction amount — only income stands out (green), an expense
 * stays in the text color with its minus sign, so lists aren't a wall of red. */
export function Money({
  value,
  colorize = false,
  flow = false,
}: {
  value: string | number;
  colorize?: boolean;
  flow?: boolean;
}) {
  const numeric = Number(value);
  const color = flow
    ? numeric > 0
      ? "#16a34a"
      : undefined
    : colorize && numeric < 0
      ? "#dc2626"
      : undefined;
  return <span style={{ color, fontVariantNumeric: "tabular-nums" }}>{formatMoney(numeric)}</span>;
}
