// Writes synthetic fixture streams. Only example domains and documentation IPs.
// Run from the repo root: node test/fixtures/generate.mjs test/fixtures
import { writeFileSync } from "node:fs";
const out = process.argv[2];
const SENT = Date.parse("2026-03-02T09:00:00Z");
const DELIV = SENT + 2000;
const iso = (ms) => new Date(ms).toISOString();
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const FIREFOX = "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0";
const browserHeaders = { accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "accept-language": "en-GB,en;q=0.9" };
const scanHeaders = { accept: "*/*" };

function click(r, m, link, secAfterDelivery, extra = {}) {
  return {
    recipientId: r, messageId: m, linkId: link, url: `https://example.com/${m}/${link}`,
    sentAt: iso(SENT), deliveredAt: iso(DELIV), clickedAt: iso(DELIV + secAfterDelivery * 1000),
    ...extra,
  };
}
const person = (ip, ua = CHROME) => ({ ip, userAgent: ua, httpMethod: "GET", headers: browserHeaders });
const H = 3600, M = 60;

const fixtures = {
  "human-only": [
    [click("r1", "m1", "offer", 2 * H, person("198.51.100.10")), "human"],
    [click("r2", "m1", "offer", 45 * M, person("198.51.100.20", SAFARI)), "human"],
    [click("r2", "m1", "terms", 49 * M, person("198.51.100.20", SAFARI)), "human"],
    [click("r1", "m2", "news", 26 * H, person("2001:db8::10", FIREFOX)), "human"],
  ],
  "scanner-only": [
    [click("r1", "m1", "offer", 1, { ip: "203.0.113.5", userAgent: "", httpMethod: "HEAD", headers: scanHeaders }), "bot"],
    [click("r1", "m1", "terms", 1, { ip: "203.0.113.5", userAgent: "", httpMethod: "HEAD", headers: scanHeaders }), "bot"],
    [click("r1", "m1", "unsubscribe", 2, { ip: "203.0.113.5", userAgent: "", httpMethod: "HEAD", headers: scanHeaders }), "bot"],
    [click("r2", "m1", "offer", 4, { ip: "203.0.113.6", userAgent: "python-requests/2.32.3", httpMethod: "GET", headers: scanHeaders }), "bot"],
    // Scanned before delivery finished, with a browser user agent.
    [{ ...click("r3", "m1", "offer", -1, { ip: "203.0.113.7", userAgent: CHROME, httpMethod: "GET", headers: scanHeaders }) }, "bot"],
  ],
  "scanner-then-human": [
    [click("r1", "m1", "offer", 2, { ip: "203.0.113.5", userAgent: CHROME, httpMethod: "HEAD", headers: scanHeaders }), "bot"],
    [click("r1", "m1", "offer", 3 * H, person("198.51.100.10")), "human"],
    [click("r2", "m1", "offer", 3, { ip: "203.0.113.8", userAgent: CHROME, httpMethod: "GET", headers: scanHeaders }), "bot"],
    [click("r2", "m1", "terms", 4, { ip: "203.0.113.8", userAgent: CHROME, httpMethod: "GET", headers: scanHeaders }), "bot"],
    [click("r2", "m1", "unsubscribe", 5, { ip: "203.0.113.8", userAgent: CHROME, httpMethod: "GET", headers: scanHeaders }), "bot"],
    [click("r2", "m1", "terms", 40 * M, person("198.51.100.20", SAFARI)), "human"],
  ],
  "burst": [
    // Ten minutes after delivery, so timing says nothing. Only the burst gives it away.
    [click("r1", "m1", "a", 10 * M, person("198.51.100.30")), "bot"],
    [click("r1", "m1", "b", 10 * M + 2, person("198.51.100.30")), "bot"],
    [click("r1", "m1", "c", 10 * M + 4, person("198.51.100.30")), "bot"],
    [click("r1", "m1", "d", 10 * M + 6, person("198.51.100.30")), "bot"],
    // A person opening two links a few minutes apart.
    [click("r2", "m1", "a", 2 * H, person("198.51.100.40")), "human"],
    [click("r2", "m1", "b", 2 * H + 3 * M, person("198.51.100.40")), "human"],
    // Two links one second apart: suspicious, but not enough to decide.
    [click("r3", "m1", "a", 2 * H, person("198.51.100.50")), "unsure"],
    [click("r3", "m1", "b", 2 * H + 1, person("198.51.100.50")), "unsure"],
  ],
  "honeypot": [
    [click("r1", "m1", "hp", 2 * H, person("203.0.113.9")), "bot"],
    [click("r1", "m1", "offer", 2 * H + 5, person("203.0.113.9")), "bot"],
    [click("r1", "m1", "offer", 5 * H, person("198.51.100.10")), "human"],
    [click("r2", "m1", "hp", 30 * M, person("203.0.113.10")), "bot"],
    [click("r2", "m1", "terms", 30 * M + 30, person("203.0.113.10")), "bot"],
    [click("r3", "m1", "offer", 4 * H, person("198.51.100.20", SAFARI)), "human"],
  ],
};

for (const [name, rows] of Object.entries(fixtures)) {
  writeFileSync(`${out}/${name}.jsonl`, rows.map(([c]) => JSON.stringify(c)).join("\n") + "\n");
  const recipients = {};
  for (const [c, v] of rows) {
    const k = `${c.recipientId}/${c.messageId}`;
    const prev = recipients[k];
    recipients[k] = prev === "human" || v === "human" ? "human" : prev === "unsure" || v === "unsure" ? "unsure" : "bot";
  }
  const sorted = Object.fromEntries(Object.entries(recipients).sort());
  writeFileSync(`${out}/${name}.expected.json`, JSON.stringify({ clicks: rows.map(([, v]) => v), recipients: sorted }, null, 2) + "\n");
}
