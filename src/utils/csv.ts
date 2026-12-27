/** Downloads rows as a CSV that Excel opens right in Portuguese: `;` between
 * columns, a decimal comma in the numbers and a BOM for the accents. A text that
 * starts like a formula (a shop's name from an imported invoice) gets a `'`, so
 * Excel shows it instead of running it; numbers, minus sign included, stay. */
export function downloadCsv(filename: string, header: string[], rows: string[][]) {
  const safe = (text: string) =>
    /^[=+\-@\t\r]/.test(text) && !/^-?[\d.,]+$/.test(text) ? `'${text}` : text;
  const quoted = (text: string) =>
    /[;"\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  const cell = (text: string) => quoted(safe(text));
  const text = [header, ...rows].map((row) => row.map(cell).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff", text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
