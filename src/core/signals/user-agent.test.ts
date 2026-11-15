import { describe, expect, test } from "vitest";
import { resolveConfig } from "../config.js";
import { normalizeClick } from "../normalize.js";
import type { NormalizedClick, SignalContext } from "../types.js";
import { userAgentPatterns } from "../data/user-agents.js";
import { userAgent } from "./user-agent.js";

function clickWith(ua: string | undefined): NormalizedClick {
  return normalizeClick(
    {
      recipientId: "r1",
      messageId: "m1",
      linkId: "l1",
      url: "https://example.com/a",
      clickedAt: "2026-01-01T00:00:10Z",
      ip: "192.0.2.10",
      userAgent: ua,
    },
    0,
  );
}

function run(ua: string | undefined) {
  const click = clickWith(ua);
  const ctx: SignalContext = { group: [click], config: resolveConfig() };
  return userAgent(click, ctx);
}

const desktopChrome =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const mobileSafari =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const firefox = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0";
const edge =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";
const headless =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36";

describe("userAgent signal", () => {
  test("no user agent recorded gives no hit", () => {
    expect(run(undefined)).toEqual([]);
  });

  test("empty string gives 0.9", () => {
    const hits = run("");
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ signal: "userAgent", strength: 0.9 });
    expect(hits[0]!.reason).toMatch(/no user agent/i);
  });

  test("whitespace only gives 0.9", () => {
    expect(run("   ")).toMatchObject([{ signal: "userAgent", strength: 0.9 }]);
  });

  test("HeadlessChrome gives 1.0 and names it", () => {
    const hits = run(headless);
    expect(hits).toMatchObject([{ signal: "userAgent", strength: 1 }]);
    expect(hits[0]!.reason).toContain("HeadlessChrome");
  });

  test("curl/8.5.0 gives 0.9 and names it", () => {
    const hits = run("curl/8.5.0");
    expect(hits).toMatchObject([{ signal: "userAgent", strength: 0.9 }]);
    expect(hits[0]!.reason).toContain("curl");
  });

  test("Google-Safety gives 1.0", () => {
    const hits = run("Mozilla/5.0 (compatible; Google-Safety)");
    expect(hits).toMatchObject([{ signal: "userAgent", strength: 1 }]);
    expect(hits[0]!.reason).toContain("Google-Safety");
  });

  test.each([
    ["desktop Chrome", desktopChrome],
    ["mobile Safari", mobileSafari],
    ["Firefox", firefox],
    ["Edge", edge],
  ])("%s gives no hit", (_name, ua) => {
    expect(run(ua)).toEqual([]);
  });

  test("a browser string that mentions JavaScript gives no hit", () => {
    expect(run(`${desktopChrome} JavaScript`)).toEqual([]);
  });

  test("matching ignores case", () => {
    expect(run("CURL/8.5.0")).toMatchObject([{ strength: 0.9 }]);
    expect(run(headless.toLowerCase())).toMatchObject([{ strength: 1 }]);
    expect(run("google-safety")).toMatchObject([{ strength: 1 }]);
  });

  test("returns only the strongest hit", () => {
    const hits = run(`${headless} python-requests/2.32.0`);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.strength).toBe(1);
  });
});

describe("userAgentPatterns data", () => {
  test("every entry is case-insensitive and has a source", () => {
    expect(userAgentPatterns.length).toBeGreaterThan(0);
    for (const p of userAgentPatterns) {
      expect(p.pattern.flags).toContain("i");
      expect(["headless", "client", "scanner"]).toContain(p.kind);
      expect(p.label).not.toBe("");
      expect(p.source).not.toBe("");
    }
  });
});
