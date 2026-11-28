/** A CSV syntax error. `line` is the 1-based line where the problem starts. */
export class CsvError extends Error {
  readonly line: number;
  constructor(message: string, line: number) {
    super(`line ${line}: ${message}`);
    this.name = "CsvError";
    this.line = line;
  }
}

export interface CsvRows {
  rows: string[][];
  /** 1-based line where each row starts. */
  lines: number[];
}

/** Parse RFC 4180 CSV and keep the start line of each row. */
export function parseCsvWithLines(text: string): CsvRows {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows: string[][] = [];
  const lines: number[] = [];
  let row: string[] = [];
  let field = "";
  let line = 1;
  let rowLine = 1;
  let i = 0;
  let pending = false; // true once the current row has any content
  const n = text.length;

  const endRow = () => {
    row.push(field);
    rows.push(row);
    lines.push(rowLine);
    row = [];
    field = "";
    pending = false;
  };

  while (i < n) {
    const ch = text[i];
    if (ch !== "\n" && !(ch === "\r" && text[i + 1] === "\n")) pending = true;
    if (ch === '"' && field === "") {
      const quoteLine = line;
      i++;
      for (;;) {
        if (i >= n) throw new CsvError("unterminated quoted field", quoteLine);
        const c = text[i];
        if (c === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i += 2;
            continue;
          }
          i++;
          const next = text[i];
          if (i < n && next !== "," && next !== "\n" && !(next === "\r" && text[i + 1] === "\n")) {
            throw new CsvError("unexpected text after a closing quote", line);
          }
          break;
        }
        if (c === "\n") line++;
        field += c;
        i++;
      }
      continue;
    }
    if (ch === ",") {
      row.push(field);
      field = "";
      i++;
    } else if (ch === "\r" && text[i + 1] === "\n") {
      endRow();
      i += 2;
      rowLine = ++line;
    } else if (ch === "\n") {
      endRow();
      i++;
      rowLine = ++line;
    } else {
      field += ch;
      i++;
    }
  }
  // Text after the last line break forms a final row; a trailing newline does not.
  if (pending) endRow();
  return { rows, lines };
}

/** Parse RFC 4180 CSV text into rows of fields. */
export function parseCsv(text: string): string[][] {
  return parseCsvWithLines(text).rows;
}
