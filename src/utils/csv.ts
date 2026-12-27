/** Rows as a CSV that Excel opens right in Portuguese: `;` between columns and
 * a decimal comma in the numbers. A text that starts like a formula (a shop's
 * name from an imported invoice) gets a `'`, so Excel shows it instead of
 * running it; numbers, minus sign included, stay. */
export function csvText(header: string[], rows: string[][]): string {
  const safe = (text: string) =>
    /^[=+\-@\t\r]/.test(text) && !/^-?[\d.,]+$/.test(text) ? `'${text}` : text;
  const quoted = (text: string) =>
    /[;"\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  const cell = (text: string) => quoted(safe(text));
  return [header, ...rows].map((row) => row.map(cell).join(";")).join("\r\n");
}

/** Downloads them, with a BOM for the accents. */
export function downloadCsv(filename: string, header: string[], rows: string[][]) {
  const text = csvText(header, rows);
  const url = URL.createObjectURL(new Blob(["\ufeff", text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
