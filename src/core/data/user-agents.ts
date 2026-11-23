/**
 * User agent patterns that point to a non-human client.
 * Each `source` is an id from docs/SOURCES.md. Do not add a pattern
 * without a source.
 *
 * Patterns marked crawler-user-agents: Copyright (c) 2017 Martin Monperrus,
 * MIT License. Full text in THIRD_PARTY_NOTICES.md.
 */
export interface UserAgentPattern {
  pattern: RegExp;
  kind: "headless" | "client" | "scanner";
  label: string;
  source: string;
}

const CUA = "crawler-user-agents";
const GOOGLE = "google-special-case-crawlers";

export const userAgentPatterns: readonly UserAgentPattern[] = Object.freeze([
  // Documented scanners.
  { pattern: /Google-Safety/i, kind: "scanner", label: "Google-Safety", source: GOOGLE },

  // Headless and automated browsers.
  { pattern: /HeadlessChrome/i, kind: "headless", label: "HeadlessChrome", source: CUA },
  { pattern: /PhantomJS/i, kind: "headless", label: "PhantomJS", source: CUA },
  { pattern: /Puppeteer/i, kind: "headless", label: "Puppeteer", source: CUA },
  { pattern: /Playwright/i, kind: "headless", label: "Playwright", source: CUA },
  { pattern: /Selenium/i, kind: "headless", label: "Selenium", source: CUA },

  // Generic HTTP clients and libraries.
  { pattern: /^curl/i, kind: "client", label: "curl", source: CUA },
  { pattern: /[wW]get/i, kind: "client", label: "Wget", source: CUA },
  { pattern: /python-requests/i, kind: "client", label: "python-requests", source: CUA },
  { pattern: /Python-urllib/i, kind: "client", label: "Python-urllib", source: CUA },
  { pattern: /aiohttp/i, kind: "client", label: "aiohttp", source: CUA },
  { pattern: /httpx/i, kind: "client", label: "httpx", source: CUA },
  { pattern: /Go-http-client/i, kind: "client", label: "Go-http-client", source: CUA },
  { pattern: /libwww-perl/i, kind: "client", label: "libwww-perl", source: CUA },
  { pattern: /okhttp/i, kind: "client", label: "okhttp", source: CUA },
  { pattern: /^Apache-HttpClient/i, kind: "client", label: "Apache-HttpClient", source: CUA },
  { pattern: /axios/i, kind: "client", label: "axios", source: CUA },
  { pattern: /node-fetch/i, kind: "client", label: "node-fetch", source: CUA },
  { pattern: /Scrapy/i, kind: "client", label: "Scrapy", source: CUA },
]);
