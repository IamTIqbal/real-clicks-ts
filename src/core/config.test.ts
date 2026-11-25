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
test("valid networks pass", () => {
  const networks = [{ cidr: "192.0.2.0/24", label: "Example", kind: "scanner" as const }];
  expect(resolveConfig({ networks }).networks).toEqual(networks);
});
test("bad network cidr throws a RangeError", () =>
  expect(() => resolveConfig({ networks: [{ cidr: "192.0.2.0/33", label: "Bad Range", kind: "scanner" }] })).toThrow(
    RangeError,
  ));
test("bad network cidr message names the entry", () =>
  expect(() => resolveConfig({ networks: [{ cidr: "nope", label: "Bad Range", kind: "scanner" }] })).toThrow(
    /Bad Range/,
  ));
test("bad network kind throws", () =>
  expect(() =>
    resolveConfig({ networks: [{ cidr: "192.0.2.0/24", label: "Odd", kind: "proxy" as "scanner" }] }),
  ).toThrow(/kind/));

test("honeypot.linkIds must be an array of strings", () =>
  expect(() => resolveConfig({ honeypot: { linkIds: "trap" as unknown as string[] } })).toThrow(/linkIds/));
test("burst.minLinks below 2 throws", () => expect(() => resolveConfig({ burst: { minLinks: 1 } })).toThrow(/minLinks/));
test("negative or NaN cut-offs throw", () => {
  expect(() => resolveConfig({ timing: { fastMs: -1 } })).toThrow(/fastMs/);
  expect(() => resolveConfig({ burst: { windowMs: Number.NaN } })).toThrow(/windowMs/);
});
test("an explicit undefined keeps the default", () =>
  expect(resolveConfig({ timing: { instantMs: undefined } }).timing.instantMs).toBe(10_000));
test("a string weight gets a clear message", () =>
  expect(() => resolveConfig({ weights: { timing: "0.5" as unknown as number } })).toThrow(/must be a number/));
