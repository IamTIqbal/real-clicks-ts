import { expect, test } from "vitest";
import { defaultConfig, resolveConfig } from "./config.js";

test("defaults have bot 70 and human 30", () => {
  expect(resolveConfig().thresholds).toEqual({ bot: 70, human: 30 });
});
test("partial options merge with defaults", () => {
  const c = resolveConfig({ weights: { timing: 0.5 }, burst: { windowMs: 5000 } });
  expect(c.weights.timing).toBe(0.5);
  expect(c.weights.userAgent).toBe(defaultConfig.weights.userAgent);
  expect(c.burst).toEqual({ ...defaultConfig.burst, windowMs: 5000 });
});
test("weight above 1 throws", () => expect(() => resolveConfig({ weights: { timing: 2 } })).toThrow(/timing/));
test("negative weight throws", () => expect(() => resolveConfig({ weights: { burst: -0.1 } })).toThrow(/burst/));
test("bot threshold not above human throws", () =>
  expect(() => resolveConfig({ thresholds: { bot: 20, human: 30 } })).toThrow(/threshold/));
test("resolveConfig does not mutate defaults", () => {
  resolveConfig({ honeypot: { linkIds: ["hp"] } });
  expect(defaultConfig.honeypot.linkIds).toEqual([]);
});
