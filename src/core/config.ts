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
  const hp = options.honeypot ?? {};
  const config: Config = {
    weights: merge(d.weights, options.weights),
    thresholds: merge(d.thresholds, options.thresholds),
    timing: merge(d.timing, options.timing),
    burst: merge(d.burst, options.burst),
    honeypot: {
      linkIds: stringList("honeypot.linkIds", hp.linkIds ?? d.honeypot.linkIds),
      urls: stringList("honeypot.urls", hp.urls ?? d.honeypot.urls),
      windowMs: hp.windowMs ?? d.honeypot.windowMs,
    },
    networks: list("networks", options.networks ?? d.networks),
    requireEvidenceForHuman: options.requireEvidenceForHuman ?? d.requireEvidenceForHuman,
  };

  for (const [id, w] of Object.entries(config.weights) as [SignalId, number][]) {
    if (typeof w !== "number") throw new RangeError(`weight for ${id} must be a number, got ${JSON.stringify(w)}`);
    if (!(w >= 0 && w <= 1)) throw new RangeError(`weight for ${id} must be between 0 and 1, got ${w}`);
  }
  const { bot, human } = config.thresholds;
  if (!(human >= 0 && bot <= 100 && bot > human)) {
    throw new RangeError(`bot threshold (${bot}) must be above human threshold (${human}), both within 0 to 100`);
  }
  const durations: [string, unknown][] = [
    ...Object.entries(config.timing).map(([k, v]): [string, unknown] => [`timing.${k}`, v]),
    ["burst.windowMs", config.burst.windowMs],
    ["burst.pairWindowMs", config.burst.pairWindowMs],
    ["honeypot.windowMs", config.honeypot.windowMs],
  ];
  for (const [name, v] of durations) {
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) {
      throw new RangeError(`${name} must be a number of milliseconds, 0 or more, got ${JSON.stringify(v)}`);
    }
  }
  const { minLinks } = config.burst;
  if (!Number.isInteger(minLinks) || minLinks < 2) {
    throw new RangeError(`burst.minLinks must be a whole number, 2 or more, got ${JSON.stringify(minLinks)}`);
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

/** Copy defaults, then apply only the option values that are not undefined. */
function merge<T extends object>(defaults: T, options: Partial<T> | undefined): T {
  const out = { ...defaults };
  for (const [k, v] of Object.entries(options ?? {})) {
    if (v !== undefined) (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

function list<T>(name: string, value: unknown): T[] {
  if (!Array.isArray(value)) throw new RangeError(`${name} must be a list, got ${JSON.stringify(value)}`);
  return [...value] as T[];
}

function stringList(name: string, value: unknown): string[] {
  const items = list<unknown>(name, value);
  if (items.some((x) => typeof x !== "string")) throw new RangeError(`${name} must be a list of strings`);
  return items as string[];
}
