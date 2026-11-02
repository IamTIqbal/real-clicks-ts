/** ISO 8601 string or milliseconds since the Unix epoch. */
export type Timestamp = string | number;

export interface ClickEvent {
  recipientId: string;
  messageId: string;
  linkId: string;
  url: string;
  clickedAt: Timestamp;
  sentAt?: Timestamp;
  deliveredAt?: Timestamp;
  ip?: string;
  userAgent?: string;
  httpMethod?: string;
  /** Request headers. Names are matched case-insensitively. */
  headers?: Record<string, string>;
}

export type Verdict = "human" | "bot" | "unsure";

export type SignalId =
  | "timing"
  | "burst"
  | "userAgent"
  | "method"
  | "headers"
  | "network"
  | "honeypot";

/** One piece of evidence that a click came from a bot. */
export interface SignalHit {
  signal: SignalId;
  /** 0 to 1. Multiplied by the signal's weight when scoring. */
  strength: number;
  reason: string;
}

export interface ClickResult {
  index: number;
  click: ClickEvent;
  /** 0 = likely human, 100 = likely bot. */
  score: number;
  verdict: Verdict;
  reasons: string[];
  hits: SignalHit[];
}

export interface RecipientResult {
  recipientId: string;
  messageId: string;
  verdict: Verdict;
  humanClicked: boolean;
  firstHumanClickAt?: string;
  humanLinkIds: string[];
  counts: { human: number; bot: number; unsure: number };
}

export interface AnalysisResult {
  clicks: ClickResult[];
  recipients: RecipientResult[];
}

export interface NetworkRange {
  cidr: string;
  label: string;
  kind: "scanner" | "datacenter";
}

export interface Config {
  weights: Record<SignalId, number>;
  thresholds: { bot: number; human: number };
  /** Delivery-to-click cut-offs in milliseconds. */
  timing: { instantMs: number; fastMs: number; quickMs: number };
  burst: { windowMs: number; minLinks: number; pairWindowMs: number };
  honeypot: { linkIds: string[]; urls: string[]; windowMs: number };
  networks: NetworkRange[];
  requireEvidenceForHuman: boolean;
}

export interface Options {
  weights?: Partial<Record<SignalId, number>>;
  thresholds?: Partial<Config["thresholds"]>;
  timing?: Partial<Config["timing"]>;
  burst?: Partial<Config["burst"]>;
  honeypot?: Partial<Config["honeypot"]>;
  networks?: NetworkRange[];
  requireEvidenceForHuman?: boolean;
}

export interface ValidationIssue {
  index: number;
  field: string;
  message: string;
}

/** A validated click with timestamps in ms and lower-cased header names. */
export interface NormalizedClick {
  index: number;
  click: ClickEvent;
  recipientId: string;
  messageId: string;
  linkId: string;
  url: string;
  clickedAt: number;
  sentAt?: number;
  deliveredAt?: number;
  ip?: string;
  userAgent?: string;
  httpMethod?: string;
  headers?: Record<string, string>;
}

export interface SignalContext {
  /** All clicks by the same recipient on the same message, this one included. */
  group: NormalizedClick[];
  config: Config;
}

export type Signal = (click: NormalizedClick, ctx: SignalContext) => SignalHit[];
