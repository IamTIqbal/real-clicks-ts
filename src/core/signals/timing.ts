import type { NormalizedClick, SignalContext, SignalHit } from "../types.js";

/** True when the timing check can run: there is a start time and no clock skew. */
export function canCheckTiming(click: NormalizedClick): boolean {
  const { clickedAt, sentAt, deliveredAt } = click;
  if (sentAt !== undefined && clickedAt < sentAt) return false;
  return (deliveredAt ?? sentAt) !== undefined;
}

/** Flags clicks that came too soon after the email arrived. */
export function timing(click: NormalizedClick, ctx: SignalContext): SignalHit[] {
  const { clickedAt, sentAt, deliveredAt } = click;
  // A click before the send time means the clocks disagree, so timing is not checked.
  if (sentAt !== undefined && clickedAt < sentAt) return [];

  if (deliveredAt !== undefined && clickedAt < deliveredAt) {
    return [hit(1, "The link was clicked before the email was delivered.")];
  }

  const start = deliveredAt ?? sentAt;
  if (start === undefined) return [];
  const from = deliveredAt !== undefined ? "delivery" : "sending";
  const delay = clickedAt - start;
  const { instantMs, fastMs, quickMs } = ctx.config.timing;

  if (delay <= instantMs) return [hit(1, `The link was clicked within ${secs(instantMs)} of ${from}.`)];
  if (delay <= fastMs) return [hit(0.6, `The link was clicked within ${secs(fastMs)} of ${from}.`)];
  if (delay <= quickMs) return [hit(0.2, `The link was clicked within ${secs(quickMs)} of ${from}.`)];
  return [];
}

function hit(strength: number, reason: string): SignalHit {
  return { signal: "timing", strength, reason };
}

function secs(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s >= 120 && s % 60 === 0) return `${s / 60} minutes`;
  return s === 1 ? "1 second" : `${s} seconds`;
}
