import { expect, test } from "vitest";
import { analyze } from "./analyze.js";
import type { ClickEvent } from "./types.js";

test("one recipient with 20,000 clicks is analysed quickly", () => {
  const start = Date.parse("2026-03-02T09:00:00Z");
  const clicks: ClickEvent[] = Array.from({ length: 20_000 }, (_, i) => ({
    recipientId: "r1",
    messageId: "m1",
    linkId: `l${i % 7}`,
    url: `https://example.com/l${i % 7}`,
    clickedAt: start + i * 60_000,
    sentAt: start,
    userAgent: "Mozilla/5.0",
  }));
  const t0 = performance.now();
  const r = analyze(clicks, { honeypot: { linkIds: ["l6"] } });
  const ms = performance.now() - t0;
  expect(r.clicks).toHaveLength(20_000);
  expect(ms).toBeLessThan(2_000);
});
