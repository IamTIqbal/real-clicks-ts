import { describe, expect, test } from "vitest";
import { readClicks } from "./read-input.js";

const good = (linkId: string) =>
  JSON.stringify({
    recipientId: "r1",
    messageId: "m1",
    linkId,
    url: `https://example.com/${linkId}`,
    clickedAt: "2026-01-01T10:00:00Z",
  });

describe("readClicks jsonl", () => {
  test("skips blank lines", () => {
    const text = `${good("a")}\n\n   \n${good("b")}\n`;
    const { clicks, errors } = readClicks(text, "jsonl");
    expect(errors).toEqual([]);
    expect(clicks.map((c) => c.linkId)).toEqual(["a", "b"]);
  });

  test("a broken JSON line on line 3 is reported and others still parse", () => {
    const text = [good("a"), good("b"), "{not json", good("d")].join("\n");
    const { clicks, errors } = readClicks(text, "jsonl");
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ line: 3 });
    expect(clicks.map((c) => c.linkId)).toEqual(["a", "b", "d"]);
  });

  test("a bad timestamp gives an error with its line number", () => {
    const bad = JSON.stringify({ ...JSON.parse(good("b")), clickedAt: "yesterday" });
    const { clicks, errors } = readClicks([good("a"), bad].join("\n"), "jsonl");
    expect(errors).toEqual([{ line: 2, message: "clickedAt is not a valid timestamp" }]);
    expect(clicks).toHaveLength(1);
  });

  test("CRLF line endings", () => {
    const { clicks, errors } = readClicks(`${good("a")}\r\n${good("b")}\r\n`, "jsonl");
    expect(errors).toEqual([]);
    expect(clicks).toHaveLength(2);
  });
});

describe("readClicks csv", () => {
  const header = "recipientId,messageId,linkId,url,clickedAt,userAgent,header.Accept-Language,extra";

  test("numeric clickedAt is read as epoch ms", () => {
    const text = `${header}\nr1,m1,l1,https://example.com/a,1767261600000,,,\n`;
    const { clicks, errors } = readClicks(text, "csv");
    expect(errors).toEqual([]);
    expect(clicks[0].clickedAt).toBe(1767261600000);
  });

  test("builds clicks, maps header columns, treats empty as missing, ignores unknown", () => {
    const text = [
      header,
      'r1,m1,l1,https://example.com/a?x=1,2026-01-01T10:00:00Z,"Mozilla/5.0 (X11, Linux)",en-US,zzz',
      "r2,m1,l1,https://example.com/a,2026-01-01T10:00:00Z,,,",
    ].join("\r\n");
    const { clicks, errors } = readClicks(text, "csv");
    expect(errors).toEqual([]);
    expect(clicks[0]).toEqual({
      recipientId: "r1",
      messageId: "m1",
      linkId: "l1",
      url: "https://example.com/a?x=1",
      clickedAt: "2026-01-01T10:00:00Z",
      userAgent: "Mozilla/5.0 (X11, Linux)",
      headers: { "Accept-Language": "en-US" },
    });
    expect(clicks[1]).toEqual({
      recipientId: "r2",
      messageId: "m1",
      linkId: "l1",
      url: "https://example.com/a",
      clickedAt: "2026-01-01T10:00:00Z",
    });
  });

  test("line numbers follow physical lines when a field has a newline", () => {
    const text = [
      "recipientId,messageId,linkId,url,clickedAt,userAgent",
      'r1,m1,l1,https://example.com/a,2026-01-01T10:00:00Z,"two\nlines"',
      "r2,m1,l1,https://example.com/a,not-a-time,",
    ].join("\n");
    const { clicks, errors } = readClicks(text, "csv");
    expect(clicks).toHaveLength(1);
    expect(errors).toEqual([{ line: 4, message: "clickedAt is not a valid timestamp" }]);
  });

  test("missing required column gives one error on line 1", () => {
    const text = "recipientId,messageId,url,clickedAt\nr1,m1,https://example.com/a,1\n";
    const { clicks, errors } = readClicks(text, "csv");
    expect(clicks).toEqual([]);
    expect(errors).toHaveLength(1);
    expect(errors[0].line).toBe(1);
    expect(errors[0].message).toMatch(/linkId/);
  });

  test("unterminated quote becomes an error, not a throw", () => {
    const text = `recipientId,messageId,linkId,url,clickedAt\n"r1,m1,l1,u,1\n`;
    const { errors } = readClicks(text, "csv");
    expect(errors).toHaveLength(1);
    expect(errors[0].line).toBe(2);
  });
});

describe("readClicks csv strictness", () => {
  test("a row with more cells than the header is an error", () => {
    const text =
      "recipientId,messageId,linkId,url,clickedAt\n" +
      "r1,m1,a,https://example.com/a,2026-01-01T00:00:00Z,surplus\n" +
      "r1,m1,b,https://example.com/b,2026-01-01T00:00:00Z\n";
    const r = readClicks(text, "csv");
    expect(r.errors).toEqual([{ line: 2, message: expect.stringMatching(/6 cells.*5/) }]);
    expect(r.clicks).toHaveLength(1);
  });
});
