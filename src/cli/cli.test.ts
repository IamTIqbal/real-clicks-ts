import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { version } from "../index.js";
import { main } from "./cli.js";

const scanner = {
  recipientId: "r1",
  messageId: "m1",
  linkId: "l1",
  url: "https://example.com/offer",
  deliveredAt: "2026-01-01T10:00:00Z",
  clickedAt: "2026-01-01T10:00:02Z",
  ip: "203.0.113.10",
  httpMethod: "HEAD",
  userAgent: "Mozilla/5.0",
};
const human = {
  ...scanner,
  clickedAt: "2026-01-01T13:00:00Z",
  ip: "198.51.100.20",
  httpMethod: "GET",
  userAgent:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  headers: { Accept: "text/html", "Accept-Language": "en-US,en;q=0.9" },
};
const jsonl = [scanner, human].map((c) => JSON.stringify(c)).join("\n") + "\n";
const STACK = /\n\s+at /;

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "real-clicks-cli-"));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function run(argv: string[]) {
  let stdout = "";
  let stderr = "";
  const code = await main(argv, {
    stdout: (s) => {
      stdout += s;
    },
    stderr: (s) => {
      stderr += s;
    },
  });
  return { code, stdout, stderr };
}

async function file(name: string, text: string): Promise<string> {
  const p = join(dir, name);
  await writeFile(p, text);
  return p;
}

describe("analyze", () => {
  test("scanner then human gives a human row and exit 0", async () => {
    const p = await file("clicks.jsonl", jsonl);
    const { code, stdout, stderr } = await run(["analyze", p]);
    expect(stderr).toBe("");
    expect(code).toBe(0);
    expect(stdout).toContain("2 clicks: 1 human, 1 bot, 0 unsure");
    expect(stdout).toContain("1 recipients with a human click out of 1");
    expect(stdout).toMatch(/recipient\s+message\s+verdict\s+human\s+bot\s+unsure/);
    const row = stdout.split("\n").find((l) => l.startsWith("r1"));
    expect(row?.trim().split(/\s+/)).toEqual(["r1", "m1", "human", "1", "1", "0"]);
  });

  test("--out writes the full result as JSON", async () => {
    const p = await file("clicks.jsonl", jsonl);
    const out = join(dir, "results.json");
    const { code, stdout } = await run(["analyze", p, "--out", out]);
    expect(code).toBe(0);
    expect(stdout).toContain(`Wrote results to ${out}`);
    const text = await readFile(out, "utf8");
    expect(text).toContain('\n  "clicks"');
    const result = JSON.parse(text);
    expect(result.recipients[0].humanClicked).toBe(true);
    expect(result.clicks).toHaveLength(2);
  });

  test("CSV input works", async () => {
    const cols = [
      "recipientId",
      "messageId",
      "linkId",
      "url",
      "deliveredAt",
      "clickedAt",
      "ip",
      "httpMethod",
      "userAgent",
      "header.accept",
      "header.accept-language",
    ];
    const row = (c: typeof scanner, accept: string, lang: string) =>
      [
        c.recipientId,
        c.messageId,
        c.linkId,
        c.url,
        c.deliveredAt,
        c.clickedAt,
        c.ip,
        c.httpMethod,
        `"${c.userAgent}"`,
        accept,
        lang,
      ].join(",");
    const csv =
      [cols.join(","), row(scanner, "", ""), row(human, "text/html", '"en-US,en;q=0.9"')].join("\n") + "\n";
    const p = await file("clicks.csv", csv);
    const { code, stdout, stderr } = await run(["analyze", p]);
    expect(stderr).toBe("");
    expect(code).toBe(0);
    expect(stdout).toContain("2 clicks: 1 human, 1 bot, 0 unsure");
  });

  test("an unknown extension needs --format", async () => {
    const p = await file("clicks.txt", jsonl);
    const r = await run(["analyze", p]);
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("--format");
    expect((await run(["analyze", p, "--format", "jsonl"])).code).toBe(0);
  });

  test("a missing file exits 2", async () => {
    const { code, stderr } = await run(["analyze", join(dir, "nope.jsonl")]);
    expect(code).toBe(2);
    expect(stderr).toContain("nope.jsonl");
    expect(stderr).not.toMatch(STACK);
  });

  test("a broken line exits 1, prints the line number, and does not analyze", async () => {
    const p = await file("bad.jsonl", [JSON.stringify(scanner), JSON.stringify(human), "{oops"].join("\n"));
    const { code, stdout, stderr } = await run(["analyze", p]);
    expect(code).toBe(1);
    expect(stderr).toContain("line 3:");
    expect(stderr).not.toMatch(STACK);
    expect(stdout).toBe("");
  });

  test("input errors are capped at 20 lines", async () => {
    const p = await file("bad.jsonl", Array.from({ length: 25 }, () => "{oops").join("\n"));
    const { code, stderr } = await run(["analyze", p]);
    expect(code).toBe(1);
    expect(stderr.trimEnd().split("\n")).toHaveLength(21);
    expect(stderr).toContain("... and 5 more");
  });

  test("--honeypot marks clicks bot", async () => {
    const p = await file("clicks.jsonl", jsonl);
    const { code, stdout } = await run(["analyze", p, "--honeypot", "l1,l9"]);
    expect(code).toBe(0);
    expect(stdout).toContain("2 clicks: 0 human, 2 bot, 0 unsure");
  });

  test("--config is read and merged with --honeypot", async () => {
    const p = await file("clicks.jsonl", jsonl);
    const cfg = await file("options.json", JSON.stringify({ honeypot: { linkIds: ["l9"] } }));
    expect((await run(["analyze", p, "--config", cfg])).stdout).toContain("1 human, 1 bot");
    const cfg2 = await file("options2.json", JSON.stringify({ honeypot: { linkIds: ["l1"] } }));
    const r = await run(["analyze", p, "--config", cfg2, "--honeypot", "l9"]);
    expect(r.stdout).toContain("0 human, 2 bot");
  });

  test("bad --config exits 2", async () => {
    const p = await file("clicks.jsonl", jsonl);
    const broken = await file("broken.json", "{not json");
    const r1 = await run(["analyze", p, "--config", broken]);
    expect(r1.code).toBe(2);
    expect(r1.stderr).toContain("broken.json");
    expect(r1.stderr).not.toMatch(STACK);
    const badRange = await file("range.json", JSON.stringify({ weights: { timing: 5 } }));
    const r2 = await run(["analyze", p, "--config", badRange]);
    expect(r2.code).toBe(2);
    expect(r2.stderr).toContain("weight for timing");
    expect(r2.stderr).not.toMatch(STACK);
  });
});

describe("usage", () => {
  test("an unknown command exits 2 and prints usage", async () => {
    const { code, stderr } = await run(["frobnicate"]);
    expect(code).toBe(2);
    expect(stderr).toContain("Usage:");
  });

  test("no arguments exits 2 and prints usage", async () => {
    const { code, stderr } = await run([]);
    expect(code).toBe(2);
    expect(stderr).toContain("Usage:");
  });

  test("analyze without a file exits 2", async () => {
    const { code, stderr } = await run(["analyze"]);
    expect(code).toBe(2);
    expect(stderr).toContain("Usage:");
  });

  test("an unknown flag exits 2", async () => {
    const p = await file("clicks.jsonl", jsonl);
    const { code, stderr } = await run(["analyze", p, "--nope"]);
    expect(code).toBe(2);
    expect(stderr).not.toMatch(STACK);
  });

  test("a bad --format exits 2", async () => {
    const p = await file("clicks.jsonl", jsonl);
    expect((await run(["analyze", p, "--format", "xml"])).code).toBe(2);
  });

  test("--help prints usage and exits 0", async () => {
    for (const flag of ["--help", "-h"]) {
      const { code, stdout } = await run([flag]);
      expect(code).toBe(0);
      expect(stdout).toContain("Usage:");
    }
  });

  test("--version prints the version", async () => {
    for (const flag of ["--version", "-v"]) {
      const { code, stdout } = await run([flag]);
      expect(code).toBe(0);
      expect(stdout.trim()).toBe(version);
    }
  });
});
