import { scoreClick } from "real-clicks";
import type { ClickEvent } from "real-clicks";

// Fixed table of link targets. The Worker only redirects to these URLs.
// It never redirects to a URL taken from the request, so it is not an open redirect.
const LINKS: Record<string, string> = {
  welcome: "https://example.com/welcome",
  pricing: "https://example.com/pricing",
  unsubscribe: "https://example.com/unsubscribe",
};

const ROUTE = /^\/c\/([^/]+)\/([^/]+)\/([^/]+)$/;

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
    }
    const url = new URL(request.url);
    const match = ROUTE.exec(url.pathname);
    if (!match) return new Response("Not found", { status: 404 });

    const [messageId, recipientId, linkId] = match.slice(1).map(safeDecode);
    const target = Object.hasOwn(LINKS, linkId) ? LINKS[linkId] : undefined;
    if (!messageId || !recipientId || !target) return new Response("Not found", { status: 404 });

    // Only the headers the scoring uses are kept. Never log cookies or
    // authorization headers.
    const headers: Record<string, string> = {};
    for (const name of ["accept", "accept-language"]) {
      const value = request.headers.get(name);
      if (value !== null) headers[name] = value;
    }

    const click: ClickEvent = {
      recipientId,
      messageId,
      linkId,
      url: target,
      clickedAt: Date.now(),
      ip: request.headers.get("cf-connecting-ip") ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
      httpMethod: request.method,
      headers,
    };
    // Optional send time in ms since the epoch, for example ?s=1767225600000.
    const sentAt = Number(url.searchParams.get("s"));
    if (url.searchParams.has("s") && Number.isFinite(sentAt)) click.sentAt = sentAt;

    try {
      // No related clicks here. The burst and honeypot signals need earlier
      // clicks from storage such as KV or D1, which this example leaves out.
      const { score, verdict, reasons } = scoreClick(click);
      console.log(JSON.stringify({ click, score, verdict, reasons }));
    } catch (err) {
      console.log(JSON.stringify({ click, error: String(err) }));
    }

    // Always redirect. The score is for reporting, not for blocking.
    return new Response(null, { status: 302, headers: { location: target } });
  },
};

function safeDecode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return "";
  }
}
