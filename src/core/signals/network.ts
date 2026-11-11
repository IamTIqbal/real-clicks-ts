import { ipInCidr, parseCidr, type Cidr } from "../cidr.js";
import type { NetworkRange, NormalizedClick, SignalContext, SignalHit } from "../types.js";

const STRENGTH: Record<NetworkRange["kind"], number> = { scanner: 1, datacenter: 0.4 };

const cache = new WeakMap<NetworkRange[], Cidr[]>();

function parsed(networks: NetworkRange[]): Cidr[] {
  let cidrs = cache.get(networks);
  if (!cidrs) {
    cidrs = networks.map((n) => parseCidr(n.cidr));
    cache.set(networks, cidrs);
  }
  return cidrs;
}

/** The click IP is inside a configured scanner or datacenter range. */
export function network(click: NormalizedClick, ctx: SignalContext): SignalHit[] {
  const { networks } = ctx.config;
  if (!click.ip || networks.length === 0) return [];
  const cidrs = parsed(networks);
  const i = cidrs.findIndex((c) => ipInCidr(click.ip!, c));
  if (i === -1) return [];
  const range = networks[i];
  return [
    {
      signal: "network",
      strength: STRENGTH[range.kind],
      reason: `IP ${click.ip} is in ${range.kind} range ${range.label} (${range.cidr})`,
    },
  ];
}
