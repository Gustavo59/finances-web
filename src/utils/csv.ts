/** Downloads rows as a CSV that Excel opens right in Portuguese: `;` between
 * columns, a decimal comma in the numbers and a BOM for the accents. */
export function downloadCsv(filename: string, header: string[], rows: string[][]) {
  const cell = (text: string) => (/[;"\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);
  const text = [header, ...rows].map((row) => row.map(cell).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff", text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
