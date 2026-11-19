/** Format rows as a plain text table: columns padded with spaces, a dashed line under the header. */
export function formatTable(headers: string[], rows: string[][]): string {
  const widths = headers.map((h, col) => Math.max(h.length, ...rows.map((r) => (r[col] ?? "").length)));
  const line = (cells: string[]) =>
    widths
      .map((w, col) => (cells[col] ?? "").padEnd(w))
      .join("  ")
      .trimEnd();
  return [line(headers), line(widths.map((w) => "-".repeat(w))), ...rows.map(line)].join("\n");
}
