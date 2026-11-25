import { describe, expect, test } from "vitest";
import { InvalidClickError, normalizeClick, normalizeHeaders, toMs, validateClick } from "./normalize.js";

const valid = {
  recipientId: "r1",
  messageId: "m1",
  linkId: "l1",
  url: "https://example.com/a",
  clickedAt: "2026-01-01T00:00:10Z",
  sentAt: "2026-01-01T00:00:00Z",
  ip: "192.0.2.10",
  userAgent: "Mozilla/5.0",
  httpMethod: "GET",
  headers: { Accept: "text/html" },
};

describe("toMs", () => {
  test("parses ISO 8601", () => expect(toMs("2026-01-01T00:00:00Z")).toBe(1767225600000));
  test("accepts epoch ms", () => expect(toMs(1767225600000)).toBe(1767225600000));
  test("rejects junk", () => expect(toMs("x")).toBeUndefined());
  test("rejects NaN", () => expect(toMs(Number.NaN)).toBeUndefined());
});

describe("validateClick", () => {
  test("accepts a full valid click", () => expect(validateClick(valid)).toEqual([]));
  test("flags missing recipientId", () => {
    const { recipientId: _, ...rest } = valid;
    expect(validateClick(rest, 4)).toEqual([
      { index: 4, field: "recipientId", message: expect.any(String) },
    ]);
  });
  test("flags empty linkId", () =>
    expect(validateClick({ ...valid, linkId: "" }).map((i) => i.field)).toEqual(["linkId"]));
  test("flags bad clickedAt", () =>
    expect(validateClick({ ...valid, clickedAt: "not a date" }).map((i) => i.field)).toEqual(["clickedAt"]));
  test("flags bad optional deliveredAt", () =>
    expect(validateClick({ ...valid, deliveredAt: "nope" }).map((i) => i.field)).toEqual(["deliveredAt"]));
  test("flags non-object headers", () =>
    expect(validateClick({ ...valid, headers: 5 }).map((i) => i.field)).toEqual(["headers"]));
  test("flags non-string header value", () =>
    expect(validateClick({ ...valid, headers: { accept: 1 } }).map((i) => i.field)).toEqual(["headers"]));
  test("flags non-object input", () =>
    expect(validateClick(null).map((i) => i.field)).toEqual(["(click)"]));
});

describe("normalize", () => {
  test("lower-cases header names", () =>
    expect(normalizeHeaders({ "Accept-Language": "en" })).toEqual({ "accept-language": "en" }));
  test("keeps missing headers missing", () => expect(normalizeHeaders(undefined)).toBeUndefined());
  test("normalizeClick converts timestamps to ms", () => {
    const n = normalizeClick(valid, 2);
    expect(n.index).toBe(2);
    expect(n.clickedAt).toBe(1767225610000);
    expect(n.sentAt).toBe(1767225600000);
    expect(n.deliveredAt).toBeUndefined();
    expect(n.headers).toEqual({ accept: "text/html" });
    expect(n.click).toBe(valid);
  });
  test("InvalidClickError carries issues", () => {
    const e = new InvalidClickError([{ index: 0, field: "url", message: "required" }]);
    expect(e).toBeInstanceOf(Error);
    expect(e.issues).toHaveLength(1);
    expect(e.message).toContain("url");
  });
});

describe("toMs strictness", () => {
  test("a short number string is not a date", () => expect(toMs("1")).toBe(1));
  test("loose text is rejected", () => expect(toMs("March 2, 2026")).toBeUndefined());
  test("ISO without offset is read as UTC", () => expect(toMs("2026-01-01T00:00:00")).toBe(1767225600000));
  test("space instead of T is accepted as UTC", () => expect(toMs("2026-01-01 00:00:00")).toBe(1767225600000));
  test("an epoch ms string is accepted", () => expect(toMs("1767225600000")).toBe(1767225600000));
  test("an offset is respected", () => expect(toMs("2026-01-01T01:00:00+01:00")).toBe(1767225600000));
  test("a date alone is midnight UTC", () => expect(toMs("2026-01-01")).toBe(1767225600000));
});
