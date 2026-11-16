import { toMs } from "./normalize.js";
import type { ClickResult, RecipientResult } from "./types.js";

/**
 * Group click results by recipient and message. Bot clicks are set aside
 * before the first human click is picked, so an early scanner click never
 * hides a later real one.
 */
export function summarize(results: ClickResult[]): RecipientResult[] {
  const groups = new Map<string, ClickResult[]>();
  for (const r of results) {
    const key = JSON.stringify([r.click.recipientId, r.click.messageId]);
    const list = groups.get(key);
    if (list) list.push(r);
    else groups.set(key, [r]);
  }

  const out: RecipientResult[] = [];
  for (const list of groups.values()) {
    const counts = { human: 0, bot: 0, unsure: 0 };
    for (const r of list) counts[r.verdict]++;
    const human = list
      .filter((r) => r.verdict === "human")
      .map((r) => ({ r, ms: toMs(r.click.clickedAt) as number }))
      .sort((a, b) => a.ms - b.ms);

    const { recipientId, messageId } = list[0].click;
    const summary: RecipientResult = {
      recipientId,
      messageId,
      verdict: counts.human > 0 ? "human" : counts.unsure > 0 ? "unsure" : "bot",
      humanClicked: counts.human > 0,
      humanLinkIds: [...new Set(human.map((x) => x.r.click.linkId))].sort(),
      counts,
    };
    if (human.length > 0) summary.firstHumanClickAt = new Date(human[0].ms).toISOString();
    out.push(summary);
  }
  return out.sort((a, b) => cmp(a.recipientId, b.recipientId) || cmp(a.messageId, b.messageId));
}

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
