import type { Config, NormalizedClick, SignalContext, SignalHit } from "../types.js";
import { between, sortedByTime } from "./window.js";

function isHoneypot(c: NormalizedClick, hp: Config["honeypot"]): boolean {
  return hp.linkIds.includes(c.linkId) || hp.urls.includes(c.url);
}

/** Hit when the click is on a honeypot link, or close in time to one by the same recipient and message. */
export function honeypot(click: NormalizedClick, ctx: SignalContext): SignalHit[] {
  const hp = ctx.config.honeypot;
  if (isHoneypot(click, hp)) {
    return [{ signal: "honeypot", strength: 1, reason: "This is the hidden trap link, which people cannot see." }];
  }

  let nearest: number | undefined;
  const t = click.clickedAt;
  for (const other of between(sortedByTime(ctx.group), t - hp.windowMs, t + hp.windowMs)) {
    if (other === click) continue;
    if (other.recipientId !== click.recipientId || other.messageId !== click.messageId) continue;
    if (!isHoneypot(other, hp)) continue;
    const gap = Math.abs(other.clickedAt - click.clickedAt);
    if (gap <= hp.windowMs && (nearest === undefined || gap < nearest)) nearest = gap;
  }
  if (nearest === undefined) return [];

  const seconds = Math.round(nearest / 1000);
  return [
    {
      signal: "honeypot",
      strength: 1,
      reason: `Clicked within ${seconds} seconds of the hidden trap link.`,
    },
  ];
}
