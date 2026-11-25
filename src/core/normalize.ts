import type { ClickEvent, NormalizedClick, Timestamp, ValidationIssue } from "./types.js";

export class InvalidClickError extends Error {
  readonly issues: ValidationIssue[];
  constructor(issues: ValidationIssue[]) {
    const first = issues.slice(0, 3).map((i) => `click ${i.index} ${i.field}: ${i.message}`);
    const more = issues.length > 3 ? ` (and ${issues.length - 3} more)` : "";
    super(`invalid click data: ${first.join("; ")}${more}`);
    this.name = "InvalidClickError";
    this.issues = issues;
  }
}

// YYYY-MM-DD, optionally followed by T or space, a time, and Z or an offset.
const ISO = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?)(Z|[+-]\d{2}:?\d{2})?)?$/i;

/**
 * Convert a timestamp to ms since the epoch, or undefined if it is not valid.
 * Accepts ms as a number or a string of digits, or ISO 8601. ISO without an offset is read as UTC.
 */
export function toMs(t: Timestamp): number | undefined {
  if (typeof t === "number") return Number.isFinite(t) ? t : undefined;
  if (typeof t !== "string") return undefined;
  const s = t.trim();
  if (/^\d+$/.test(s)) return Number(s);
  const m = ISO.exec(s);
  if (!m) return undefined;
  // No offset means UTC, so results do not depend on the machine's time zone.
  const [, date, time = "00:00", rawOffset = "Z"] = m;
  const offset = rawOffset.toUpperCase() === "Z" ? "Z" : `${rawOffset.slice(0, 3)}:${rawOffset.slice(-2)}`;
  const ms = Date.parse(`${date}T${time}${offset}`);
  return Number.isNaN(ms) ? undefined : ms;
}

const REQUIRED = ["recipientId", "messageId", "linkId", "url"] as const;
const OPTIONAL_STRINGS = ["ip", "userAgent", "httpMethod"] as const;
const OPTIONAL_TIMES = ["sentAt", "deliveredAt"] as const;

/** Check that a value is a usable ClickEvent. Returns an empty list when it is. */
export function validateClick(value: unknown, index = 0): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const add = (field: string, message: string) => issues.push({ index, field, message });

  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    add("(click)", "must be an object");
    return issues;
  }
  const v = value as Record<string, unknown>;

  for (const f of REQUIRED) {
    if (typeof v[f] !== "string" || v[f] === "") add(f, "is required and must be a non-empty string");
  }
  if (v.clickedAt === undefined) add("clickedAt", "is required");
  else if (toMs(v.clickedAt as Timestamp) === undefined) add("clickedAt", "is not a valid timestamp");
  for (const f of OPTIONAL_TIMES) {
    if (v[f] !== undefined && toMs(v[f] as Timestamp) === undefined) add(f, "is not a valid timestamp");
  }
  for (const f of OPTIONAL_STRINGS) {
    if (v[f] !== undefined && typeof v[f] !== "string") add(f, "must be a string");
  }
  if (v.headers !== undefined) {
    const h = v.headers;
    if (typeof h !== "object" || h === null || Array.isArray(h)) add("headers", "must be an object");
    else if (Object.values(h).some((x) => typeof x !== "string")) add("headers", "values must be strings");
  }
  return issues;
}

/** Copy headers with lower-case names. */
export function normalizeHeaders(h?: Record<string, string>): Record<string, string> | undefined {
  if (!h) return undefined;
  const out: Record<string, string> = {};
  for (const [k, val] of Object.entries(h)) out[k.toLowerCase()] = val;
  return out;
}

/** Normalize a click that has already passed validateClick. */
export function normalizeClick(click: ClickEvent, index: number): NormalizedClick {
  return {
    index,
    click,
    recipientId: click.recipientId,
    messageId: click.messageId,
    linkId: click.linkId,
    url: click.url,
    clickedAt: toMs(click.clickedAt) as number,
    sentAt: click.sentAt === undefined ? undefined : toMs(click.sentAt),
    deliveredAt: click.deliveredAt === undefined ? undefined : toMs(click.deliveredAt),
    ip: click.ip,
    userAgent: click.userAgent,
    httpMethod: click.httpMethod,
    headers: normalizeHeaders(click.headers),
  };
}
