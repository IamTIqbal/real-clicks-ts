import { appendFileSync } from "node:fs";
import { createServer } from "node:http";
import { scoreClick } from "real-clicks";
import type { ClickEvent } from "real-clicks";

const PORT = Number(process.env.PORT ?? 8787);
const CLICKS_FILE = process.env.CLICKS_FILE ?? "./clicks.jsonl";
const KEEP_MS = 10 * 60 * 1000;

// Fixed table of link targets. The server only redirects to these URLs.
// It never redirects to a URL taken from the request, so it is not an open redirect.
const LINKS: Record<string, string> = {
  welcome: "https://example.com/welcome",
  pricing: "https://example.com/pricing",
  unsubscribe: "https://example.com/unsubscribe",
};

const ROUTE = /^\/c\/([^/]+)\/([^/]+)\/([^/]+)$/;

// Recent clicks per recipient and message, kept for 10 minutes,
// so the burst signal can compare a click with the ones before it.
const recent = new Map<string, ClickEvent[]>();

function remember(key: string, click: ClickEvent, now: number): ClickEvent[] {
  const earlier = (recent.get(key) ?? []).filter((c) => now - Number(c.clickedAt) < KEEP_MS);
  recent.set(key, [...earlier, click]);
  return earlier;
}

// Once a minute, drop recipients with no click in the last 10 minutes,
// so the map does not grow forever on a long-running server.
setInterval(() => {
  const now = Date.now();
  for (const [key, clicks] of recent) {
    if (clicks.every((c) => now - Number(c.clickedAt) >= KEEP_MS)) recent.delete(key);
  }
}, 60_000).unref();

// Only the headers the scoring uses are kept. Never store cookies or
// authorization headers in a click log.
const KEPT_HEADERS = ["accept", "accept-language"];

function safeDecode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return "";
  }
}

const server = createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { allow: "GET, HEAD" }).end("Method not allowed");
    return;
  }
  const url = new URL(req.url ?? "/", "http://localhost");
  const match = ROUTE.exec(url.pathname);
  const [messageId = "", recipientId = "", linkId = ""] = match ? match.slice(1).map(safeDecode) : [];
  const target = Object.hasOwn(LINKS, linkId) ? LINKS[linkId] : undefined;
  if (!messageId || !recipientId || !target) {
    res.writeHead(404).end("Not found");
    return;
  }

  const headers: Record<string, string> = {};
  for (const name of KEPT_HEADERS) {
    const value = req.headers[name];
    if (value !== undefined) headers[name] = Array.isArray(value) ? value.join(", ") : value;
  }

  const now = Date.now();
  const click: ClickEvent = {
    recipientId,
    messageId,
    linkId,
    url: target,
    clickedAt: now,
    ip: req.socket.remoteAddress,
    userAgent: req.headers["user-agent"],
    httpMethod: req.method,
    headers,
  };
  // Optional send time in ms since the epoch, for example ?s=1767225600000.
  const sentAt = Number(url.searchParams.get("s"));
  if (url.searchParams.has("s") && Number.isFinite(sentAt)) click.sentAt = sentAt;

  try {
    const related = remember(`${recipientId}\n${messageId}`, click, now);
    const { score, verdict, reasons } = scoreClick(click, related);
    appendFileSync(CLICKS_FILE, JSON.stringify(click) + "\n");
    console.log(JSON.stringify({ messageId, recipientId, linkId, score, verdict, reasons }));
  } catch (err) {
    console.error(String(err));
  }

  // Always redirect. The score is for reporting, not for blocking.
  res.writeHead(302, { location: target }).end();
});

server.listen(PORT, () => {
  console.log(`Listening on http://localhost:${PORT}`);
});
