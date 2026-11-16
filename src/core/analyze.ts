import { resolveConfig } from "./config.js";
import { InvalidClickError, normalizeClick, validateClick } from "./normalize.js";
import { combine } from "./score.js";
import { burst } from "./signals/burst.js";
import { headers } from "./signals/headers.js";
import { honeypot } from "./signals/honeypot.js";
import { method } from "./signals/method.js";
import { network } from "./signals/network.js";
import { timing } from "./signals/timing.js";
import { userAgent } from "./signals/user-agent.js";
import { summarize } from "./summary.js";
import type {
  AnalysisResult,
  ClickEvent,
  ClickResult,
  Config,
  NormalizedClick,
  Options,
  Signal,
  ValidationIssue,
} from "./types.js";

const SIGNALS: Signal[] = [honeypot, timing, burst, userAgent, method, headers, network];

/** Score a batch of clicks and summarize them per recipient and message. Results keep input order. */
export function analyze(clicks: ClickEvent[], options?: Options): AnalysisResult {
  const config = resolveConfig(options);
  const normalized = validateAll(clicks, 0).map((c, i) => normalizeClick(c, i));

  const groups = new Map<string, NormalizedClick[]>();
  for (const n of normalized) {
    const key = groupKey(n);
    const list = groups.get(key);
    if (list) list.push(n);
    else groups.set(key, [n]);
  }

  const results = normalized.map((n) => scoreOne(n, groups.get(groupKey(n)) as NormalizedClick[], config));
  return { clicks: results, recipients: summarize(results) };
}

/**
 * Score one click as it arrives. `related` holds earlier (or later) clicks by
 * the same recipient on the same message; they are used for burst and honeypot.
 */
export function scoreClick(click: ClickEvent, related: ClickEvent[] = [], options?: Options): ClickResult {
  const config = resolveConfig(options);
  const [target, ...others] = validateAll([click, ...related], 0).map((c, i) => normalizeClick(c, i));
  const key = groupKey(target);
  const group = [target, ...others.filter((o) => groupKey(o) === key)];
  return scoreOne(target, group, config);
}

function scoreOne(n: NormalizedClick, group: NormalizedClick[], config: Config): ClickResult {
  const ctx = { group, config };
  const hits = SIGNALS.flatMap((signal) => signal(n, ctx));
  const hasEvidence =
    n.sentAt !== undefined || n.deliveredAt !== undefined || n.userAgent !== undefined;
  const { score, verdict, reasons, hits: sorted } = combine(hits, config, hasEvidence);
  return { index: n.index, click: n.click, score, verdict, reasons, hits: sorted };
}

function validateAll(clicks: unknown[], offset: number): ClickEvent[] {
  const issues: ValidationIssue[] = clicks.flatMap((c, i) => validateClick(c, i + offset));
  if (issues.length > 0) throw new InvalidClickError(issues);
  return clicks as ClickEvent[];
}

function groupKey(n: NormalizedClick): string {
  return JSON.stringify([n.recipientId, n.messageId]);
}
