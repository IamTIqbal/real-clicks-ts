import type { NormalizedClick, SignalContext, SignalHit } from "../types.js";
import { between, sortedByTime } from "./window.js";

function seconds(ms: number): string {
  const s = Math.max(1, Math.ceil(ms / 1000));
  return s === 1 ? "1 second" : `${s} seconds`;
}

/**
 * Scanners often open every link in a message within a few seconds.
 * Strength 1 when `click` lies in a window of `burst.windowMs` with clicks on
 * at least `burst.minLinks` distinct links; 0.6 when a click on another link
 * lies within `burst.pairWindowMs`. Only clicks with the same recipient and
 * message count, whatever the caller puts in the group.
 */
export function burst(click: NormalizedClick, ctx: SignalContext): SignalHit[] {
  const { windowMs, minLinks, pairWindowMs } = ctx.config.burst;
  const t = click.clickedAt;
  const reach = Math.max(windowMs, pairWindowMs);

  // Same recipient and message, near enough in time to matter, sorted by time.
  const near = between(sortedByTime(ctx.group), t - reach, t + reach).filter(
    (c) => c !== click && c.recipientId === click.recipientId && c.messageId === click.messageId,
  );
  near.push(click);
  near.sort((a, b) => a.clickedAt - b.clickedAt || a.index - b.index);

  // Slide a window [start, start + windowMs] over the clicks; every window that
  // can hold `click` starts at a click time in [t - windowMs, t].
  let best = 0;
  let bestSpan = 0;
  const counts = new Map<string, number>();
  let end = 0;
  for (let start = 0; start < near.length; start++) {
    const from = near[start]!.clickedAt;
    if (from > t) break;
    while (end < near.length && near[end]!.clickedAt <= from + windowMs) {
      const id = near[end]!.linkId;
      counts.set(id, (counts.get(id) ?? 0) + 1);
      end++;
    }
    if (from + windowMs >= t && counts.size > best) {
      best = counts.size;
      bestSpan = near[end - 1]!.clickedAt - from;
    }
    const id = near[start]!.linkId;
    const left = counts.get(id)! - 1;
    if (left === 0) counts.delete(id);
    else counts.set(id, left);
  }

  if (best >= minLinks) {
    return [
      {
        signal: "burst",
        strength: 1,
        reason: `Clicked ${best} different links within ${seconds(bestSpan)}.`,
      },
    ];
  }

  let pairGap = Infinity;
  for (const c of near) {
    const gap = Math.abs(c.clickedAt - t);
    if (c.linkId !== click.linkId && gap <= pairWindowMs && gap < pairGap) pairGap = gap;
  }
  if (pairGap !== Infinity) {
    return [
      {
        signal: "burst",
        strength: 0.6,
        reason: `Clicked 2 different links within ${seconds(pairGap)}.`,
      },
    ];
  }
  return [];
}
