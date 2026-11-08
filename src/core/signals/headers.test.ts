import { describe, expect, test } from "vitest";
import { resolveConfig } from "../config.js";
import { normalizeClick } from "../normalize.js";
import type { ClickEvent, SignalContext } from "../types.js";
import { headers } from "./headers.js";

const base: ClickEvent = {
  recipientId: "r1",
  messageId: "m1",
  linkId: "l1",
  url: "https://example.com/a",
  clickedAt: "2026-01-01T00:00:10Z",
};

function run(h?: Record<string, string>) {
  const click = normalizeClick({ ...base, headers: h }, 0);
  const ctx: SignalContext = { group: [click], config: resolveConfig() };
  return headers(click, ctx);
}

describe("headers", () => {
  test("no headers field gives no hit at all", () => expect(run(undefined)).toEqual([]));
  test("both headers present gives no hit", () => {
    expect(run({ accept: "text/html", "accept-language": "en" })).toEqual([]);
  });
  test("missing accept-language gives 0.6", () => {
    expect(run({ accept: "text/html" })).toEqual([
      { signal: "headers", strength: 0.6, reason: expect.any(String) },
    ]);
  });
  test("mixed-case Accept-Language counts as present", () => {
    expect(run({ Accept: "text/html", "Accept-Language": "en" })).toEqual([]);
  });
  test("missing accept gives 0.4", () => {
    expect(run({ "accept-language": "en" })).toEqual([
      { signal: "headers", strength: 0.4, reason: expect.any(String) },
    ]);
  });
  test("empty headers object gives both hits", () => {
    expect(run({}).map((x) => x.strength)).toEqual([0.6, 0.4]);
  });
  test("empty value counts as missing", () => {
    expect(run({ accept: "", "accept-language": "en" }).map((x) => x.strength)).toEqual([0.4]);
  });
});
