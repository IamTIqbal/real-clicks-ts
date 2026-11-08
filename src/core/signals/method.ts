import type { NormalizedClick, SignalContext, SignalHit } from "../types.js";

/** HEAD requests and unusual methods suggest a scanner, not a browser. */
export function method(click: NormalizedClick, _ctx: SignalContext): SignalHit[] {
  if (!click.httpMethod) return [];
  const m = click.httpMethod.toUpperCase();
  if (m === "GET") return [];
  if (m === "HEAD") {
    return [{ signal: "method", strength: 1, reason: "The request used HEAD, which browsers do not send for link clicks." }];
  }
  return [{ signal: "method", strength: 0.5, reason: `The request used ${m} instead of GET.` }];
}
