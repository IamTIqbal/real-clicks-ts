/** Format rows as a plain text table: columns padded with spaces, a dashed line under the header. */
export function formatTable(headers: string[], rows: string[][]): string {
  const widths = headers.map((h) => h.length);
  for (const r of rows) {
    for (let col = 0; col < widths.length; col++) {
      const len = (r[col] ?? "").length;
      if (len > widths[col]) widths[col] = len;
    }
  }
  const line = (cells: string[]) =>
    widths
      .map((w, col) => (cells[col] ?? "").padEnd(w))
      .join("  ")
      .trimEnd();
  return [line(headers), line(widths.map((w) => "-".repeat(w))), ...rows.map(line)].join("\n");
}
