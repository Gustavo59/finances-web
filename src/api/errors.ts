import { isAxiosError } from "axios";

/** What went wrong, for the user: the API's own `detail` when it sent one. */
export function errorText(error: unknown): string {
  if (!isAxiosError(error)) return error instanceof Error ? error.message : String(error);
  if (!error.response) return "A API não respondeu. Confira se ela está rodando.";
  // FastAPI: {"detail": "..."}, or a list of {"msg": "..."} when a field is invalid.
  const detail = (error.response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((d: { msg?: string }) => d.msg).join("; ");
  return `Erro na API (${error.response.status}).`;
}
