import type { NormalizedClick, SignalContext, SignalHit } from "../types.js";

/** Browsers send Accept and Accept-Language. Many scanners do not. */
export function headers(click: NormalizedClick, _ctx: SignalContext): SignalHit[] {
  const h = click.headers;
  if (!h) return [];
  const hits: SignalHit[] = [];
  if (!h["accept-language"]) {
    hits.push({ signal: "headers", strength: 0.6, reason: "The request had no Accept-Language header." });
  }
  if (!h["accept"]) {
    hits.push({ signal: "headers", strength: 0.4, reason: "The request had no Accept header." });
  }
  return hits;
}
