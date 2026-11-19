#!/usr/bin/env node
import { realpathSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { extname } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { analyze, resolveConfig, version } from "../index.js";
import type { AnalysisResult, Options } from "../index.js";
import { readClicks } from "./read-input.js";
import { formatTable } from "./table.js";

export interface Io {
  stdout?: (s: string) => void;
  stderr?: (s: string) => void;
}

const USAGE = `Usage: real-clicks analyze <file> [options]

Read click events from a JSONL or CSV file and tell human clicks from
security scanner clicks.

Options:
  --format jsonl|csv   Input format. Default: from the file extension.
  --out <file>         Write the full result as JSON to this file.
  --config <file>      JSON file with analysis options.
  --honeypot <ids>     Comma-separated honeypot link ids.
  -h, --help           Show this help.
  -v, --version        Show the version.
`;

const MAX_ERRORS = 20;

const EXTENSIONS: Record<string, "jsonl" | "csv"> = {
  ".jsonl": "jsonl",
  ".ndjson": "jsonl",
  ".json-lines": "jsonl",
  ".csv": "csv",
};

/** A known failure with an exit code. Printed without a stack trace. */
class CliError extends Error {
  constructor(
    message: string,
    readonly code: number,
    readonly showUsage = false,
  ) {
    super(message);
  }
}

/** Run the CLI. `argv` excludes node and the script path. Returns the exit code. */
export async function main(argv: string[], io: Io = {}): Promise<number> {
  const out = io.stdout ?? ((s: string) => void process.stdout.write(s));
  const err = io.stderr ?? ((s: string) => void process.stderr.write(s));
  try {
    return await run(argv, out, err);
  } catch (e) {
    if (e instanceof CliError) {
      err(`real-clicks: ${e.message}\n`);
      if (e.showUsage) err(`\n${USAGE}`);
      return e.code;
    }
    throw e;
  }
}

async function run(argv: string[], out: (s: string) => void, err: (s: string) => void): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      strict: true,
      options: {
        format: { type: "string" },
        out: { type: "string" },
        config: { type: "string" },
        honeypot: { type: "string" },
        help: { type: "boolean", short: "h" },
        version: { type: "boolean", short: "v" },
      },
    });
  } catch (e) {
    throw new CliError((e as Error).message, 2, true);
  }
  const { values, positionals } = parsed;

  if (values.help) {
    out(USAGE);
    return 0;
  }
  if (values.version) {
    out(`${version}\n`);
    return 0;
  }

  const [command, file, ...extra] = positionals;
  if (command === undefined) throw new CliError("missing command", 2, true);
  if (command !== "analyze") throw new CliError(`unknown command: ${command}`, 2, true);
  if (file === undefined) throw new CliError("missing input file", 2, true);
  if (extra.length > 0) throw new CliError(`unexpected argument: ${extra[0]}`, 2, true);

  const format = pickFormat(file, values.format);
  const options = await loadOptions(values.config, values.honeypot);
  const text = await readText(file, "input file");

  const { clicks, errors } = readClicks(text, format);
  if (errors.length > 0) {
    for (const e of errors.slice(0, MAX_ERRORS)) err(`line ${e.line}: ${e.message}\n`);
    if (errors.length > MAX_ERRORS) err(`... and ${errors.length - MAX_ERRORS} more\n`);
    return 1;
  }

  const result = analyze(clicks, options);
  out(summary(result));

  if (values.out !== undefined) {
    try {
      await writeFile(values.out, `${JSON.stringify(result, null, 2)}\n`);
    } catch (e) {
      throw new CliError(`cannot write ${values.out}: ${(e as Error).message}`, 2);
    }
    out(`Wrote results to ${values.out}\n`);
  }
  return 0;
}

function pickFormat(file: string, flag: string | undefined): "jsonl" | "csv" {
  if (flag !== undefined) {
    if (flag !== "jsonl" && flag !== "csv") {
      throw new CliError(`--format must be jsonl or csv, got ${flag}`, 2, true);
    }
    return flag;
  }
  const format = EXTENSIONS[extname(file).toLowerCase()];
  if (format === undefined) {
    throw new CliError(`cannot tell the format of ${file} from its extension; use --format jsonl or --format csv`, 2);
  }
  return format;
}

async function loadOptions(configPath: string | undefined, honeypot: string | undefined): Promise<Options> {
  let options: Options = {};
  if (configPath !== undefined) {
    const text = await readText(configPath, "config file");
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch (e) {
      throw new CliError(`config file ${configPath} is not valid JSON: ${(e as Error).message}`, 2);
    }
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw new CliError(`config file ${configPath} must contain a JSON object`, 2);
    }
    options = value as Options;
  }
  if (honeypot !== undefined) {
    const ids = honeypot
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s !== "");
    const existing = options.honeypot?.linkIds ?? [];
    options = { ...options, honeypot: { ...options.honeypot, linkIds: [...existing, ...ids] } };
  }
  try {
    resolveConfig(options);
  } catch (e) {
    if (e instanceof RangeError || e instanceof TypeError) {
      throw new CliError(`bad options${configPath ? ` in ${configPath}` : ""}: ${e.message}`, 2);
    }
    throw e;
  }
  return options;
}

async function readText(path: string, what: string): Promise<string> {
  try {
    return await readFile(path, "utf8");
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    const reason = code === "ENOENT" ? "no such file" : (e as Error).message;
    throw new CliError(`cannot read ${what} ${path}: ${reason}`, 2);
  }
}

function summary(result: AnalysisResult): string {
  const totals = { human: 0, bot: 0, unsure: 0 };
  for (const c of result.clicks) totals[c.verdict]++;
  const withHuman = result.recipients.filter((r) => r.humanClicked).length;
  const table = formatTable(
    ["recipient", "message", "verdict", "human", "bot", "unsure"],
    result.recipients.map((r) => [
      r.recipientId,
      r.messageId,
      r.verdict,
      String(r.counts.human),
      String(r.counts.bot),
      String(r.counts.unsure),
    ]),
  );
  return (
    `${result.clicks.length} clicks: ${totals.human} human, ${totals.bot} bot, ${totals.unsure} unsure\n` +
    `${withHuman} recipients with a human click out of ${result.recipients.length}\n\n` +
    `${table}\n`
  );
}

function isMain(): boolean {
  const script = process.argv[1];
  if (!script) return false;
  try {
    return import.meta.url === pathToFileURL(realpathSync(script)).href;
  } catch {
    return false;
  }
}

if (isMain()) {
  process.exitCode = await main(process.argv.slice(2));
}
