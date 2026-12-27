import { useCallback, useState } from "react";

const read = (key: string) => new URLSearchParams(window.location.search).get(key);

/** Changes the address in place, keeping what the router stored in that history entry. */
function write(key: string, value: string) {
  const params = new URLSearchParams(window.location.search);
  if (value) params.set(key, value);
  else params.delete(key);
  const query = params.toString();
  window.history.replaceState(
    window.history.state,
    "",
    window.location.pathname + (query ? `?${query}` : ""),
  );
}

/**
 * A filter kept in the address, so that reloading a list or coming back to it
 * finds it as it was left. `fallback` is what no parameter means.
 */
export function useUrlState<T extends string>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => (read(key) as T | null) ?? fallback);
  const set = useCallback(
    (next: T) => {
      setValue(next);
      write(key, next === fallback ? "" : next);
    },
    [key, fallback],
  );
  return [value, set] as const;
}

/** The same for several values; `initial` only counts when the address has none. */
export function useUrlList(key: string, initial: string[] = []) {
  const [value, setValue] = useState<string[]>(() => read(key)?.split(",") ?? initial);
  const set = useCallback(
    (next: string[]) => {
      setValue(next);
      write(key, next.join(","));
    },
    [key],
  );
  return [value, set] as const;
}

/** The same for a number, null for none. */
export function useUrlNumber(key: string) {
  const [text, setText] = useUrlState<string>(key, "");
  const value = text !== "" && Number.isFinite(Number(text)) ? Number(text) : null;
  const set = useCallback(
    (next: number | null) => setText(next == null ? "" : String(next)),
    [setText],
  );
  return [value, set] as const;
}
