import { expect, test } from "vitest";
import { analyze, scoreClick } from "./analyze.js";
import { InvalidClickError } from "./normalize.js";
import type { ClickEvent } from "./types.js";

const CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const base = {
  recipientId: "r1",
  messageId: "m1",
  sentAt: "2026-01-01T00:00:00Z",
  deliveredAt: "2026-01-01T00:00:01Z",
};
const scanner = (linkId: string, sec: number): ClickEvent => ({
  ...base,
  linkId,
  url: `https://example.com/${linkId}`,
  clickedAt: new Date(Date.parse(base.deliveredAt) + sec * 1000).toISOString(),
  ip: "203.0.113.5",
  userAgent: CHROME,
  httpMethod: "HEAD",
  headers: { accept: "*/*" },
});
const human = (linkId: string, sec: number): ClickEvent => ({
  ...base,
  linkId,
  url: `https://example.com/${linkId}`,
  clickedAt: new Date(Date.parse(base.deliveredAt) + sec * 1000).toISOString(),
  ip: "198.51.100.7",
  userAgent: CHROME,
  httpMethod: "GET",
  headers: { accept: "text/html", "accept-language": "en-GB,en;q=0.9" },
});

test("a scanner click then a later human click: recipient clicked", () => {
  const r = analyze([scanner("a", 2), human("a", 3 * 3600)]);
  expect(r.clicks.map((c) => c.verdict)).toEqual(["bot", "human"]);
  expect(r.recipients).toHaveLength(1);
  expect(r.recipients[0].humanClicked).toBe(true);
  expect(r.recipients[0].firstHumanClickAt).toBe("2026-01-01T03:00:01.000Z");
});

test("results keep input order for shuffled input", () => {
  const clicks = [human("b", 7200), scanner("a", 2), scanner("b", 3), scanner("c", 4)];
  const r = analyze(clicks);
  expect(r.clicks.map((c) => c.index)).toEqual([0, 1, 2, 3]);
  expect(r.clicks.map((c) => c.click)).toEqual(clicks);
  expect(r.clicks.map((c) => c.verdict)).toEqual(["human", "bot", "bot", "bot"]);
});

test("identical clicks give identical results", () => {
  const r = analyze([human("a", 7200), human("a", 7200)]);
  expect(r.clicks[0].score).toBe(r.clicks[1].score);
  expect(r.clicks[0].verdict).toBe(r.clicks[1].verdict);
});

test("throws InvalidClickError naming the bad index", () => {
  const bad = { ...human("a", 10), clickedAt: "never" } as ClickEvent;
  try {
    analyze([human("a", 10), bad]);
    expect.unreachable();
  } catch (e) {
    expect(e).toBeInstanceOf(InvalidClickError);
    expect((e as InvalidClickError).issues[0]).toMatchObject({ index: 1, field: "clickedAt" });
  }
});

test("a click with no timing and no user agent is unsure", () => {
  const r = analyze([{ recipientId: "r1", messageId: "m1", linkId: "a", url: "https://example.com/a", clickedAt: 0 }]);
  expect(r.clicks[0]).toMatchObject({ score: 0, verdict: "unsure" });
});

test("options reach the signals", () => {
  const r = analyze([human("hp", 7200), human("a", 7210)], { honeypot: { linkIds: ["hp"] } });
  expect(r.clicks.map((c) => c.verdict)).toEqual(["bot", "bot"]);
  expect(r.clicks[1].reasons[0]).toMatch(/trap/);
});

test("empty input gives empty results", () => expect(analyze([])).toEqual({ clicks: [], recipients: [] }));

test("scoreClick uses related clicks for burst", () => {
  const c = { ...human("c", 7204) };
  const alone = scoreClick(c);
  const withBurst = scoreClick(c, [human("a", 7200), human("b", 7202)]);
  expect(alone.hits.some((h) => h.signal === "burst")).toBe(false);
  expect(withBurst.hits.some((h) => h.signal === "burst")).toBe(true);
  expect(withBurst.score).toBeGreaterThan(alone.score);
});

test("scoreClick ignores related clicks from other recipients", () => {
  const c = human("c", 7204);
  const r = scoreClick(c, [{ ...human("a", 7200), recipientId: "r2" }, { ...human("b", 7202), recipientId: "r2" }]);
  expect(r.hits.some((h) => h.signal === "burst")).toBe(false);
});

test("scoreClick validates its input", () =>
  expect(() => scoreClick({ ...human("a", 1), url: "" })).toThrow(InvalidClickError));

test("a click before sentAt with no user agent is unsure, not human", () => {
  const r = scoreClick({
    recipientId: "r1", messageId: "m1", linkId: "a", url: "https://example.com/a",
    clickedAt: "2026-01-01T08:59:00Z", sentAt: "2026-01-01T09:00:00Z",
  });
  expect(r.verdict).toBe("unsure");
});
