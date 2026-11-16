import { expect, test } from "vitest";
import { summarize } from "./summary.js";
import type { ClickResult, Verdict } from "./types.js";

let n = 0;
function result(recipientId: string, messageId: string, linkId: string, clickedAt: string, verdict: Verdict): ClickResult {
  const index = n++;
  return {
    index,
    click: { recipientId, messageId, linkId, url: `https://example.com/${linkId}`, clickedAt },
    score: verdict === "bot" ? 90 : verdict === "human" ? 0 : 50,
    verdict,
    reasons: [],
    hits: [],
  };
}

test("an early bot click does not hide a later human click", () => {
  const [r] = summarize([
    result("r1", "m1", "a", "2026-01-01T00:00:03Z", "bot"),
    result("r1", "m1", "a", "2026-01-01T02:00:00Z", "human"),
  ]);
  expect(r).toMatchObject({
    recipientId: "r1",
    messageId: "m1",
    verdict: "human",
    humanClicked: true,
    firstHumanClickAt: "2026-01-01T02:00:00.000Z",
    humanLinkIds: ["a"],
    counts: { human: 1, bot: 1, unsure: 0 },
  });
});
test("only bot clicks gives bot", () => {
  const [r] = summarize([result("r1", "m1", "a", "2026-01-01T00:00:03Z", "bot")]);
  expect(r.verdict).toBe("bot");
  expect(r.humanClicked).toBe(false);
  expect(r.firstHumanClickAt).toBeUndefined();
});
test("unsure beats bot when there is no human click", () => {
  const [r] = summarize([
    result("r1", "m1", "a", "2026-01-01T00:00:03Z", "bot"),
    result("r1", "m1", "b", "2026-01-01T00:10:00Z", "unsure"),
  ]);
  expect(r.verdict).toBe("unsure");
});
test("first human click is the earliest, whatever the input order", () => {
  const [r] = summarize([
    result("r1", "m1", "b", "2026-01-01T05:00:00Z", "human"),
    result("r1", "m1", "a", "2026-01-01T03:00:00Z", "human"),
    result("r1", "m1", "a", "2026-01-01T04:00:00Z", "human"),
  ]);
  expect(r.firstHumanClickAt).toBe("2026-01-01T03:00:00.000Z");
  expect(r.humanLinkIds).toEqual(["a", "b"]);
});
test("groups by recipient and message, sorted", () => {
  const out = summarize([
    result("r2", "m1", "a", "2026-01-01T03:00:00Z", "human"),
    result("r1", "m2", "a", "2026-01-01T03:00:00Z", "bot"),
    result("r1", "m1", "a", "2026-01-01T03:00:00Z", "human"),
  ]);
  expect(out.map((r) => `${r.recipientId}/${r.messageId}`)).toEqual(["r1/m1", "r1/m2", "r2/m1"]);
});
test("keys containing separators do not collide", () => {
  const out = summarize([
    result("a/b", "c", "x", "2026-01-01T03:00:00Z", "human"),
    result("a", "b/c", "x", "2026-01-01T03:00:00Z", "bot"),
  ]);
  expect(out).toHaveLength(2);
});
