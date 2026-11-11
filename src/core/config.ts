import { parseCidr } from "./cidr.js";
import type { Config, Options, SignalId } from "./types.js";

export const defaultConfig: Readonly<Config> = Object.freeze({
  weights: {
    timing: 0.9,
    burst: 0.85,
    userAgent: 0.9,
    method: 0.85,
    headers: 0.6,
    network: 0.8,
    honeypot: 1,
  },
  thresholds: { bot: 70, human: 30 },
  timing: { instantMs: 10_000, fastMs: 60_000, quickMs: 300_000 },
  burst: { windowMs: 10_000, minLinks: 3, pairWindowMs: 2_000 },
  honeypot: { linkIds: [], urls: [], windowMs: 60_000 },
  networks: [],
  requireEvidenceForHuman: true,
});

/** Merge options with the defaults and check the result. Throws on bad values. */
export function resolveConfig(options: Options = {}): Config {
  const d = defaultConfig;
  const config: Config = {
    weights: { ...d.weights, ...options.weights },
    thresholds: { ...d.thresholds, ...options.thresholds },
    timing: { ...d.timing, ...options.timing },
    burst: { ...d.burst, ...options.burst },
    honeypot: {
      linkIds: [...(options.honeypot?.linkIds ?? d.honeypot.linkIds)],
      urls: [...(options.honeypot?.urls ?? d.honeypot.urls)],
      windowMs: options.honeypot?.windowMs ?? d.honeypot.windowMs,
    },
    networks: [...(options.networks ?? d.networks)],
    requireEvidenceForHuman: options.requireEvidenceForHuman ?? d.requireEvidenceForHuman,
  };

  for (const [id, w] of Object.entries(config.weights) as [SignalId, number][]) {
    if (typeof w !== "number" || !(w >= 0 && w <= 1)) {
      throw new RangeError(`weight for ${id} must be between 0 and 1, got ${w}`);
    }
  }
  const { bot, human } = config.thresholds;
  if (!(human >= 0 && bot <= 100 && bot > human)) {
    throw new RangeError(`bot threshold (${bot}) must be above human threshold (${human}), both within 0 to 100`);
  }
  config.networks.forEach((n, i) => {
    const name = `networks[${i}] (${n?.label ?? "no label"})`;
    if (n?.kind !== "scanner" && n?.kind !== "datacenter") {
      throw new RangeError(`${name}: kind must be "scanner" or "datacenter", got ${String(n?.kind)}`);
    }
    try {
      parseCidr(String(n.cidr));
    } catch (e) {
      throw new RangeError(`${name}: ${(e as Error).message}`);
    }
  });
  return config;
}
