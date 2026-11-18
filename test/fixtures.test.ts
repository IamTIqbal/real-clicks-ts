import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { analyze } from "../src/index.js";
import type { ClickEvent, Verdict } from "../src/index.js";

const names = ["human-only", "scanner-only", "scanner-then-human", "burst", "honeypot"];
const dir = new URL("./fixtures/", import.meta.url);

interface Expected {
  clicks: Verdict[];
  recipients: Record<string, Verdict>;
}

describe.each(names)("fixture %s", (name) => {
  const clicks: ClickEvent[] = readFileSync(new URL(`${name}.jsonl`, dir), "utf8")
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((l) => JSON.parse(l));
  const expected: Expected = JSON.parse(readFileSync(new URL(`${name}.expected.json`, dir), "utf8"));
  const result = analyze(clicks, { honeypot: { linkIds: ["hp"] } });

  test("click verdicts", () => {
    const got = result.clicks.map((c) => ({ verdict: c.verdict, score: c.score, reasons: c.reasons }));
    expect(got.map((g) => g.verdict), JSON.stringify(got, null, 1)).toEqual(expected.clicks);
  });
  test("recipient verdicts", () => {
    const got = Object.fromEntries(result.recipients.map((r) => [`${r.recipientId}/${r.messageId}`, r.verdict]));
    expect(got).toEqual(expected.recipients);
  });
});
