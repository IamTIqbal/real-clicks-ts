# Sources

This file lists every piece of outside data in real-clicks. Each section
gives the source, its licence and what we took from it. The id in each
heading is the `source` value used in the code.

## crawler-user-agents

- Name: crawler-user-agents, by Martin Monperrus and contributors
- URL: https://github.com/monperrus/crawler-user-agents
- File: `crawler-user-agents.json`
- Commit: `af899c7ce3204f59cf64a2a240a4b982ebbc2711` (2026-11-28)
- Retrieved: 2026-12-01
- Licence: MIT
- Copyright: Copyright (c) 2017 Martin Monperrus
- Used in: `src/core/data/user-agents.ts`

What we took: these user agent patterns, used as case-insensitive
regular expressions.

- Headless and automated browsers: `HeadlessChrome`, `PhantomJS`,
  `Puppeteer`, `Playwright`, `Selenium`.
- HTTP clients and libraries: `^curl`, `[wW]get`, `python-requests`,
  `Python-urllib`, `aiohttp`, `httpx`, `Go-http-client`, `libwww-perl`,
  `okhttp`, `^Apache-HttpClient`, `axios`, `node-fetch`, `Scrapy`.

The MIT licence asks that the copyright notice and permission notice be
kept with copies of the work. The full licence text is at
https://github.com/monperrus/crawler-user-agents/blob/af899c7ce3204f59cf64a2a240a4b982ebbc2711/LICENSE

## google-special-case-crawlers

- Name: Google special-case crawlers
- URL: https://developers.google.com/crawling/docs/crawlers-fetchers/google-special-case-crawlers
- Page last updated: 2026-11-23
- Retrieved: 2026-12-01
- Licence: Creative Commons Attribution 4.0 (CC BY 4.0)
- Attribution: Content from Google for Developers, licensed under CC BY 4.0.
- Used in: `src/core/data/user-agents.ts`

What we took: the user agent token `Google-Safety`. The page says this
user agent handles abuse-specific crawling, such as malware discovery.

## Email security vendors

No email security vendor publishes the IP ranges or user agents of its
link scanners. We checked Microsoft, Proofpoint, Mimecast, Barracuda,
Google, Cisco, Trend Micro and Sophos on 2026-12-01. They publish
nothing, or only the IP ranges their mail servers send from. So
real-clicks includes no vendor ranges or vendor user agents.

General cloud IP range files (Azure Service Tags, Microsoft 365
endpoints, Google goog.json and cloud.json, AWS ip-ranges.json) state no
licence for the data, and they also cover ordinary customers. real-clicks
does not include them. Users can add their own ranges through the
`networks` option.

## Documents behind the rules

These documents back some rules. No data was copied from them.

- Microsoft Defender for Office 365, "Safe Links":
  https://learn.microsoft.com/en-us/defender-office-365/safe-links-about
  It says URLs are scanned before the message is delivered, and that
  delivery can wait for the scan. This is why a click recorded before
  `deliveredAt`, or within seconds of it, counts against the click.
- Barracuda, link protection notes:
  https://documentation.campus.barracuda.com/wiki/spaces/SEN/pages/7798841
  It says links are clicked to check them.

The burst, HEAD request and header rules are our own heuristics. No
vendor documents them.
