import { userAgentPatterns, type UserAgentPattern } from "../data/user-agents.js";
import type { NormalizedClick, SignalContext, SignalHit } from "../types.js";

const STRENGTH: Record<UserAgentPattern["kind"] | "empty", number> = {
  empty: 0.9,
  headless: 1,
  client: 0.9,
  scanner: 1,
};

const REASON: Record<UserAgentPattern["kind"], (label: string) => string> = {
  headless: (l) => `The user agent is a headless or automated browser (${l}).`,
  client: (l) => `The user agent is a non-browser HTTP client (${l}).`,
  scanner: (l) => `The user agent is a known link scanner (${l}).`,
};

/**
 * Check the user agent. A click with no recorded user agent gives no hit.
 * An empty one, or a known bot pattern, gives one hit: the strongest.
 */
export function userAgent(click: NormalizedClick, _ctx: SignalContext): SignalHit[] {
  const ua = click.userAgent;
  if (ua === undefined) return [];
  if (ua.trim() === "") {
    return [{ signal: "userAgent", strength: STRENGTH.empty, reason: "The request sent no user agent." }];
  }

  let best: UserAgentPattern | undefined;
  for (const p of userAgentPatterns) {
    if (p.pattern.test(ua) && (!best || STRENGTH[p.kind] > STRENGTH[best.kind])) best = p;
  }
  if (!best) return [];
  return [{ signal: "userAgent", strength: STRENGTH[best.kind], reason: REASON[best.kind](best.label) }];
}
