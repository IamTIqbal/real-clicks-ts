import { describe, expect, test } from "vitest";
import { resolveConfig } from "../config.js";
import { normalizeClick } from "../normalize.js";
import type { ClickEvent, SignalContext } from "../types.js";
import { method } from "./method.js";

const base: ClickEvent = {
  recipientId: "r1",
  messageId: "m1",
  linkId: "l1",
  url: "https://example.com/a",
  clickedAt: "2026-01-01T00:00:10Z",
};

function run(httpMethod?: string) {
  const click = normalizeClick({ ...base, httpMethod }, 0);
  const ctx: SignalContext = { group: [click], config: resolveConfig() };
  return method(click, ctx);
}

describe("method", () => {
  test("HEAD gives 1.0", () => {
    expect(run("HEAD")).toEqual([{ signal: "method", strength: 1, reason: expect.any(String) }]);
  });
  test("lower-case head gives 1.0", () => {
    expect(run("head")).toEqual([{ signal: "method", strength: 1, reason: expect.any(String) }]);
  });
  test("GET gives no hit", () => expect(run("GET")).toEqual([]));
  test("lower-case get gives no hit", () => expect(run("get")).toEqual([]));
  test("missing method gives no hit", () => expect(run(undefined)).toEqual([]));
  test("POST gives 0.5", () => {
    expect(run("POST")).toEqual([{ signal: "method", strength: 0.5, reason: expect.any(String) }]);
  });
});
