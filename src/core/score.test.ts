import { expect, test } from "vitest";
import { resolveConfig } from "./config.js";
import { combine } from "./score.js";
import type { SignalHit } from "./types.js";

const config = resolveConfig();
const hit = (signal: SignalHit["signal"], strength: number, reason = signal): SignalHit => ({ signal, strength, reason });

test("no hits scores 0", () => expect(combine([], config, true).score).toBe(0));
test("one hit of weight 0.9 and strength 1 scores 90", () =>
  expect(combine([hit("timing", 1)], config, true).score).toBe(90));
test("honeypot alone scores 100", () => expect(combine([hit("honeypot", 1)], config, true).score).toBe(100));
test("hits worth 0.54 and 0.36 combine to 71 and bot", () => {
  // timing weight 0.9 * 0.6 = 0.54, headers weight 0.6 * 0.6 = 0.36
  const r = combine([hit("timing", 0.6), hit("headers", 0.6)], config, true);
  expect(r.score).toBe(71);
  expect(r.verdict).toBe("bot");
});
test("thresholds: 29 human, 30 unsure, 70 bot", () => {
  const c = resolveConfig({ weights: { timing: 1 } });
  expect(combine([hit("timing", 0.29)], c, true).verdict).toBe("human");
  expect(combine([hit("timing", 0.3)], c, true).verdict).toBe("unsure");
  expect(combine([hit("timing", 0.7)], c, true).verdict).toBe("bot");
});
test("no evidence and no hits is unsure", () => expect(combine([], config, false).verdict).toBe("unsure"));
test("no evidence is human when the rule is off", () =>
  expect(combine([], resolveConfig({ requireEvidenceForHuman: false }), false).verdict).toBe("human"));
test("reasons are ordered strongest first", () => {
  const r = combine([hit("headers", 0.4, "weak"), hit("userAgent", 1, "strong"), hit("timing", 0.6, "mid")], config, true);
  expect(r.reasons).toEqual(["strong", "mid", "weak"]);
  expect(r.hits.map((h) => h.reason)).toEqual(["strong", "mid", "weak"]);
});
test("a zero weight removes a signal", () =>
  expect(combine([hit("timing", 1)], resolveConfig({ weights: { timing: 0 } }), true).score).toBe(0));
