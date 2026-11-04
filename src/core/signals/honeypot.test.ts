import { describe, expect, test } from "vitest";
import { resolveConfig } from "../config.js";
import { normalizeClick } from "../normalize.js";
import type { ClickEvent, Config, NormalizedClick, Options } from "../types.js";
import { honeypot } from "./honeypot.js";

const T0 = Date.parse("2026-01-01T10:00:00Z");

let nextIndex = 0;
function click(over: Partial<ClickEvent> = {}): NormalizedClick {
  const event: ClickEvent = {
    recipientId: "r1",
    messageId: "m1",
    linkId: "a",
    url: "https://example.com/a",
    clickedAt: T0,
    ...over,
  };
  return normalizeClick(event, nextIndex++);
}

const hpOptions: Options = { honeypot: { linkIds: ["hp"], urls: ["https://example.com/trap"] } };

function run(target: NormalizedClick, group: NormalizedClick[], config: Config = resolveConfig(hpOptions)) {
  return honeypot(target, { group, config });
}

describe("honeypot", () => {
  test("a click on a honeypot linkId gives 1.0", () => {
    const c = click({ linkId: "hp", url: "https://example.com/x" });
    const hits = run(c, [c]);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ signal: "honeypot", strength: 1 });
    expect(hits[0].reason).toMatch(/hidden trap link/);
  });

  test("a click whose url is in honeypot.urls gives 1.0", () => {
    const c = click({ linkId: "z", url: "https://example.com/trap" });
    const hits = run(c, [c]);
    expect(hits).toHaveLength(1);
    expect(hits[0].strength).toBe(1);
  });

  test("a url that only partly matches is not a honeypot", () => {
    const c = click({ url: "https://example.com/trap?x=1" });
    expect(run(c, [c])).toEqual([]);
  });

  test("another link 20 s after the honeypot click by the same recipient and message gives 1.0", () => {
    const hp = click({ linkId: "hp", clickedAt: T0 });
    const other = click({ linkId: "b", clickedAt: T0 + 20_000 });
    const hits = run(other, [hp, other]);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ signal: "honeypot", strength: 1 });
    expect(hits[0].reason).toMatch(/20 seconds/);
  });

  test("another link 20 s before the honeypot click also gives 1.0", () => {
    const other = click({ linkId: "b", clickedAt: T0 });
    const hp = click({ linkId: "hp", clickedAt: T0 + 20_000 });
    expect(run(other, [other, hp])).toHaveLength(1);
  });

  test("another link 5 min after the honeypot click gives no hit", () => {
    const hp = click({ linkId: "hp", clickedAt: T0 });
    const other = click({ linkId: "b", clickedAt: T0 + 300_000 });
    expect(run(other, [hp, other])).toEqual([]);
  });

  test("the same recipient on a different message gives no hit", () => {
    const hp = click({ linkId: "hp", messageId: "m2", clickedAt: T0 });
    const other = click({ linkId: "b", messageId: "m1", clickedAt: T0 + 20_000 });
    expect(run(other, [hp, other])).toEqual([]);
  });

  test("ignores honeypot clicks by other recipients or messages in a mixed group", () => {
    const hpOtherRecipient = click({ linkId: "hp", recipientId: "r2", clickedAt: T0 });
    const hpOtherMessage = click({ linkId: "hp", messageId: "m2", clickedAt: T0 + 1_000 });
    const plain = click({ linkId: "c", clickedAt: T0 + 2_000 });
    const target = click({ linkId: "b", clickedAt: T0 + 5_000 });
    expect(run(target, [hpOtherRecipient, hpOtherMessage, plain, target])).toEqual([]);
  });

  test("with no honeypot configured there is never a hit", () => {
    const config = resolveConfig();
    const hp = click({ linkId: "hp", url: "https://example.com/trap", clickedAt: T0 });
    const other = click({ linkId: "b", clickedAt: T0 + 1_000 });
    expect(run(hp, [hp, other], config)).toEqual([]);
    expect(run(other, [hp, other], config)).toEqual([]);
  });
});
