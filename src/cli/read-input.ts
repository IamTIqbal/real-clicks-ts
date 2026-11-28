import { validateClick } from "../core/normalize.js";
import type { ClickEvent } from "../core/types.js";
import { CsvError, parseCsvWithLines } from "./csv.js";

export interface InputError {
  /** 1-based physical line in the input file. */
  line: number;
  message: string;
}

export interface ReadResult {
  clicks: ClickEvent[];
  errors: InputError[];
}

const REQUIRED_COLUMNS = ["recipientId", "messageId", "linkId", "url", "clickedAt"] as const;
const FIELDS = new Set<string>([
  ...REQUIRED_COLUMNS,
  "sentAt",
  "deliveredAt",
  "ip",
  "userAgent",
  "httpMethod",
]);
const TIME_FIELDS = new Set<string>(["clickedAt", "sentAt", "deliveredAt"]);
const HEADER_PREFIX = "header.";

/** Read clicks from JSONL or CSV text. Bad records become line-numbered errors. */
export function readClicks(text: string, format: "jsonl" | "csv"): ReadResult {
  return format === "csv" ? readCsv(text) : readJsonl(text);
}

/** Validate a record and add it to the result, or add its issues as errors. */
function accept(value: unknown, line: number, out: ReadResult): void {
  const issues = validateClick(value);
  if (issues.length === 0) out.clicks.push(value as ClickEvent);
  else for (const i of issues) out.errors.push({ line, message: `${i.field} ${i.message}` });
}

function readJsonl(text: string): ReadResult {
  const out: ReadResult = { clicks: [], errors: [] };
  const lines = text.split("\n");
  for (let idx = 0; idx < lines.length; idx++) {
    const raw = lines[idx].trim();
    if (raw === "") continue;
    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      out.errors.push({ line: idx + 1, message: `invalid JSON: ${message}` });
      continue;
    }
    accept(value, idx + 1, out);
  }
  return out;
}

function readCsv(text: string): ReadResult {
  const out: ReadResult = { clicks: [], errors: [] };
  let parsed;
  try {
    parsed = parseCsvWithLines(text);
  } catch (err) {
    if (err instanceof CsvError) {
      out.errors.push({ line: err.line, message: err.message.replace(/^line \d+: /, "") });
      return out;
    }
    throw err;
  }
  const { rows, lines } = parsed;
  if (rows.length === 0) return out;

  const header = rows[0].map((h) => h.trim());
  const missing = REQUIRED_COLUMNS.filter((c) => !header.includes(c));
  if (missing.length > 0) {
    out.errors.push({ line: 1, message: `missing required column(s): ${missing.join(", ")}` });
    return out;
  }

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    // A blank line parses as one empty cell; skip it.
    if (row.length === 1 && row[0] === "") continue;
    if (row.length > header.length) {
      out.errors.push({
        line: lines[r],
        message: `row has ${row.length} cells, but the header has ${header.length}`,
      });
      continue;
    }
    const click: Record<string, unknown> = {};
    const headers: Record<string, string> = {};
    let hasHeaders = false;
    header.forEach((name, col) => {
      const cell = row[col];
      if (cell === undefined || cell === "") return;
      if (name.startsWith(HEADER_PREFIX) && name.length > HEADER_PREFIX.length) {
        headers[name.slice(HEADER_PREFIX.length)] = cell;
        hasHeaders = true;
      } else if (FIELDS.has(name)) {
        click[name] = TIME_FIELDS.has(name) && /^\d+$/.test(cell) ? Number(cell) : cell;
      }
    });
    if (hasHeaders) click.headers = headers;
    accept(click, lines[r], out);
  }
  return out;
}
