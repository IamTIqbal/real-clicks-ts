import type { Config, SignalHit, Verdict } from "./types.js";

export interface Combined {
  score: number;
  verdict: Verdict;
  reasons: string[];
  /** Hits sorted strongest first. */
  hits: SignalHit[];
}

/**
 * Combine hits as independent evidence:
 * score = 100 * (1 - product of (1 - weight * strength)).
 * `hasEvidence` is false when neither timing nor user agent could be checked;
 * then a click cannot be called human if config.requireEvidenceForHuman is set.
 */
export function combine(hits: SignalHit[], config: Config, hasEvidence: boolean): Combined {
  const effect = (h: SignalHit) => clamp01(config.weights[h.signal] * h.strength);
  let notBot = 1;
  for (const h of hits) notBot *= 1 - effect(h);
  const score = Math.round(100 * (1 - notBot));

  let verdict: Verdict;
  if (score >= config.thresholds.bot) verdict = "bot";
  else if (score < config.thresholds.human) verdict = "human";
  else verdict = "unsure";
  if (verdict === "human" && !hasEvidence && config.requireEvidenceForHuman) verdict = "unsure";

  const sorted = hits
    .map((h, i) => ({ h, i, e: effect(h) }))
    .sort((a, b) => b.e - a.e || a.i - b.i)
    .map((x) => x.h);
  return { score, verdict, reasons: sorted.map((h) => h.reason), hits: sorted };
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}
