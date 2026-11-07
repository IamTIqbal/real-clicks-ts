import { describe, expect, test } from "vitest";
import { defaultConfig, resolveConfig } from "../config.js";
import type { Config, NormalizedClick } from "../types.js";
import { timing } from "./timing.js";

const T0 = 1767225600000; // 2026-01-01T00:00:00Z
const S = 1000;

function click(fields: Partial<NormalizedClick>): NormalizedClick {
  const base = {
    index: 0,
    recipientId: "r1",
    messageId: "m1",
    linkId: "l1",
    url: "https://example.com/a",
    clickedAt: T0,
  };
  const c = { ...base, ...fields };
  return { ...c, click: { ...c } };
}

function run(c: NormalizedClick, config: Config = defaultConfig) {
  return timing(c, { group: [c], config });
}

describe("timing", () => {
  test("3 s after delivery gives 1", () => {
    const hits = run(click({ deliveredAt: T0, clickedAt: T0 + 3 * S }));
    expect(hits).toEqual([{ signal: "timing", strength: 1, reason: expect.any(String) }]);
  });

  test("45 s after delivery gives 0.6", () => {
    expect(run(click({ deliveredAt: T0, clickedAt: T0 + 45 * S })).map((h) => h.strength)).toEqual([0.6]);
  });

  test("4 min after delivery gives 0.2", () => {
    expect(run(click({ deliveredAt: T0, clickedAt: T0 + 240 * S })).map((h) => h.strength)).toEqual([0.2]);
  });

  test("2 h after delivery gives no hit", () => {
    expect(run(click({ deliveredAt: T0, clickedAt: T0 + 7200 * S }))).toEqual([]);
  });

  test("5 s before delivery gives 1 with a clear reason", () => {
    const hits = run(click({ sentAt: T0 - 60 * S, deliveredAt: T0, clickedAt: T0 - 5 * S }));
    expect(hits).toHaveLength(1);
    expect(hits[0]!.strength).toBe(1);
    expect(hits[0]!.reason).toContain("before the email was delivered");
  });

  test("click before sentAt gives no hit", () => {
    expect(run(click({ sentAt: T0, clickedAt: T0 - 5 * S }))).toEqual([]);
    expect(run(click({ sentAt: T0, deliveredAt: T0 + 2 * S, clickedAt: T0 - 5 * S }))).toEqual([]);
  });

  test("no sentAt and no deliveredAt gives no hit", () => {
    expect(run(click({ clickedAt: T0 }))).toEqual([]);
  });

  test("uses sentAt when there is no delivery time", () => {
    expect(run(click({ sentAt: T0, clickedAt: T0 + 3 * S })).map((h) => h.strength)).toEqual([1]);
  });

  test("delivery time is used over send time", () => {
    // 3 s after delivery, 10 min after send: fast.
    const fast = click({ sentAt: T0 - 600 * S, deliveredAt: T0, clickedAt: T0 + 3 * S });
    expect(run(fast).map((h) => h.strength)).toEqual([1]);
    // 2 min after send would be 0.2, but 5 s after delivery is 1.
    const late = click({ sentAt: T0, deliveredAt: T0 + 115 * S, clickedAt: T0 + 120 * S });
    expect(run(late).map((h) => h.strength)).toEqual([1]);
  });

  test("reads cut-offs from config", () => {
    const config = resolveConfig({ timing: { instantMs: 1 * S, fastMs: 2 * S, quickMs: 3 * S } });
    expect(run(click({ deliveredAt: T0, clickedAt: T0 + 2500 }), config).map((h) => h.strength)).toEqual([0.2]);
    expect(run(click({ deliveredAt: T0, clickedAt: T0 + 4 * S }), config)).toEqual([]);
  });
});
