import { useEffect, useMemo, useRef } from "react";

/** Enter pressed twice in a row submits a form twice before its button can
 * show it is saving: `start` is false for the second one, until the save
 * fails (`release`) or the form opens again. */
export function useSubmitOnce(open: boolean) {
  const busy = useRef(false);
  useEffect(() => {
    if (open) busy.current = false;
  }, [open]);
  return useMemo(
    () => ({
      start: () => !busy.current && (busy.current = true),
      release: () => {
        busy.current = false;
      },
    }),
    [],
  );
}
