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

export function Money({ value, colorize = false }: { value: string | number; colorize?: boolean }) {
  const numeric = Number(value);
  const color = colorize ? (numeric < 0 ? "#cf1322" : "#3f8600") : undefined;
  return <span style={{ color, fontVariantNumeric: "tabular-nums" }}>{formatMoney(numeric)}</span>;
}
