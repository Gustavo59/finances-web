/** Currencies offered for wallet money (any ISO code works in the API). */
export const CURRENCIES = ["BRL", "USD", "EUR", "JPY", "GBP", "CHF", "KRW", "CNY", "ARS", "CLP"];

/** Currencies without cents. */
export const wholeUnits = (currency: string) => ["JPY", "KRW", "CLP"].includes(currency);

const formatters = new Map<string, Intl.NumberFormat>();

/** "¥ 13.000", "€ 99,13", "R$ 10,00" — any currency, pt-BR style. */
export function formatCurrency(value: string | number, currency = "BRL"): string {
  let f = formatters.get(currency);
  if (!f) {
    f = new Intl.NumberFormat("pt-BR", { style: "currency", currency });
    formatters.set(currency, f);
  }
  return f.format(Number(value));
}
