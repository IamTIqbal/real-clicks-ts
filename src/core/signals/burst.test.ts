import { describe, expect, test } from "vitest";
import { resolveConfig } from "../config.js";
import { normalizeClick } from "../normalize.js";
import type { NormalizedClick, SignalContext } from "../types.js";
import { burst } from "./burst.js";

const T0 = Date.parse("2026-01-05T10:00:00Z");
const config = resolveConfig();

function click(index: number, linkId: string, offsetMs: number, messageId = "m1"): NormalizedClick {
  return normalizeClick(
    {
      recipientId: "r1",
      messageId,
      linkId,
      url: `https://example.com/${linkId}`,
      clickedAt: T0 + offsetMs,
      ip: "192.0.2.10",
    },
    index,
  );
}

function ctx(group: NormalizedClick[]): SignalContext {
  return { group, config };
}

describe("burst", () => {
  test("3 distinct links within 8 s give every click strength 1", () => {
    const group = [click(0, "a", 0), click(1, "b", 4_000), click(2, "c", 8_000)];
    for (const c of group) {
      const hits = burst(c, ctx(group));
      expect(hits).toHaveLength(1);
      expect(hits[0]).toMatchObject({ signal: "burst", strength: 1 });
      expect(hits[0]!.reason).toMatch(/3 different links within 8 seconds/);
    }
  });

  test("the same link clicked 3 times gives no hit", () => {
    const group = [click(0, "a", 0), click(1, "a", 500), click(2, "a", 1_000)];
    for (const c of group) expect(burst(c, ctx(group))).toEqual([]);
  });

  test("2 distinct links 1 s apart give 0.6", () => {
    const group = [click(0, "a", 0), click(1, "b", 1_000)];
    for (const c of group) {
      const hits = burst(c, ctx(group));
      expect(hits).toHaveLength(1);
      expect(hits[0]).toMatchObject({ signal: "burst", strength: 0.6 });
      expect(hits[0]!.reason).toMatch(/2 different links within 1 second\b/);
    }
  });

  test("2 links 30 s apart give no hit", () => {
    const group = [click(0, "a", 0), click(1, "b", 30_000)];
    for (const c of group) expect(burst(c, ctx(group))).toEqual([]);
  });

  test("3 links within 8 s on two different messages give no hit", () => {
    const group = [click(0, "a", 0, "m1"), click(1, "b", 4_000, "m2"), click(2, "c", 8_000, "m1")];
    for (const c of group) expect(burst(c, ctx(group))).toEqual([]);
  });

  test("a click outside the burst window gets no hit", () => {
    const group = [click(0, "a", 0), click(1, "b", 4_000), click(2, "c", 8_000), click(3, "d", 25_000)];
    expect(burst(group[3]!, ctx(group))).toEqual([]);
  });

  test("unsorted group input gives the same result", () => {
    const sorted = [click(0, "a", 0), click(1, "b", 4_000), click(2, "c", 8_000), click(3, "d", 30_000)];
    const shuffled = [sorted[2]!, sorted[3]!, sorted[0]!, sorted[1]!];
    for (const c of sorted) {
      expect(burst(c, ctx(shuffled))).toEqual(burst(c, ctx(sorted)));
    }
    expect(burst(sorted[0]!, ctx(shuffled))[0]?.strength).toBe(1);
  });
});
