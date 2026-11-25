# real-clicks

Tell real human clicks apart from email security scanner clicks in your link tracking.

Email security services such as Microsoft Defender Safe Links, Proofpoint, Mimecast and Barracuda open links in an email to check them for malware. Many of them do this before the reader sees the message. Your click tracker records those visits as clicks, so your reports count bots as people.

real-clicks looks at each click and gives it a score from 0 (likely human) to 100 (likely bot), a verdict and the reasons. It then tells you, per recipient and message, whether a real person clicked. It has no runtime dependencies and uses no Node-only APIs, so it runs in Node, Cloudflare Workers, Deno and browsers.

## Install

real-clicks needs Node 22 or later for the CLI. It is not on npm yet. To use it now, clone the repo and build it:

```sh
git clone https://github.com/IamTIqbal/real-clicks-ts.git
cd real-clicks-ts
npm install
npm run build
npm link        # makes the real-clicks command and package available
```

## Use it in code

```ts
import { analyze } from "real-clicks";

const result = analyze(clicks, { honeypot: { linkIds: ["hp"] } });

for (const r of result.recipients) {
  console.log(r.recipientId, r.messageId, r.humanClicked ? "clicked" : "no real click");
}
for (const c of result.clicks.filter((c) => c.verdict === "bot")) {
  console.log(c.click.linkId, c.score, c.reasons.join(" "));
}
```

Each click looks like this. Only the first five fields are required.

```json
{
  "recipientId": "r1",
  "messageId": "m1",
  "linkId": "offer",
  "url": "https://example.com/offer",
  "clickedAt": "2026-03-02T12:00:02Z",
  "sentAt": "2026-03-02T09:00:00Z",
  "deliveredAt": "2026-03-02T09:00:02Z",
  "ip": "198.51.100.10",
  "userAgent": "Mozilla/5.0 ...",
  "httpMethod": "GET",
  "headers": { "accept": "text/html", "accept-language": "en-GB" }
}
```

Times can be ISO 8601 strings or milliseconds since 1970, as a number or a string of digits. An ISO time without a time zone is read as UTC. `analyze` throws an `InvalidClickError` that lists every bad click. Use `validateClick` to check clicks one by one first.

To score clicks one at a time as they arrive, use `scoreClick(click, related, options)`. Pass the same recipient's other clicks on the same message as `related`, so that bursts and honeypot hits can be found.

## Use the CLI

```sh
real-clicks analyze clicks.jsonl
real-clicks analyze clicks.csv --out results.json --honeypot hp
```

```
6 clicks: 2 human, 4 bot, 0 unsure
2 of 2 recipients had a human click.

recipient  message  verdict  human  bot  unsure
---------  -------  -------  -----  ---  ------
r1         m1       human    1      1    0
r2         m1       human    1      3    0
```

The input is JSON Lines (one click per line) or CSV. CSV columns use the field names above. Put request headers in columns named `header.<name>`, for example `header.accept-language`. Other options:

- `--format jsonl|csv` sets the format when the file extension does not.
- `--honeypot hp,trap2` names the hidden honeypot link ids.
- `--config options.json` loads options (see "Tune it").
- The command exits with 1 if the input has bad lines, and lists them by line number. It exits with 2 for usage or config errors.

## Examples

- [examples/cloudflare-worker](examples/cloudflare-worker) is a redirect Worker that scores and logs each click.
- [examples/node-http](examples/node-http) is a plain Node server that does the same and writes `clicks.jsonl` for the CLI.

## How the scoring works

Each signal looks at one thing and returns evidence with a strength from 0 to 1. Each signal has a weight. The score combines the evidence like this:

```
score = 100 * (1 - product of (1 - weight * strength))
```

No evidence gives 0. One strong signal gives a high score on its own. Several weak signals add up, but the score never passes 100.

| Signal | What it checks | Weight |
|---|---|---|
| honeypot | A click on a hidden link that people cannot see, or another click by the same recipient on the same message within 60 seconds of it | 1.0 |
| timing | Clicked before the email was delivered, or within 10 seconds (strength 1), 60 seconds (0.6) or 5 minutes (0.2) of delivery. Without a delivery time, the send time is used. | 0.9 |
| userAgent | An empty user agent, a headless browser, an HTTP library such as curl, or Google's `Google-Safety` crawler | 0.9 |
| burst | The same recipient clicked 3 or more different links in the same message within 10 seconds (1.0), or 2 links within 2 seconds (0.6) | 0.85 |
| method | A `HEAD` request (1.0), or a method other than `GET` (0.5) | 0.85 |
| network | The IP is in a range you supplied: `scanner` ranges (1.0) or `datacenter` ranges (0.4) | 0.8 |
| headers | No `Accept-Language` header (0.6) or no `Accept` header (0.4) | 0.6 |

A score of 70 or more is `bot`. Below 30 is `human`. Anything between is `unsure`. A click is never called `human` if neither timing nor user agent could be checked, because there is too little to go on. It is `unsure` instead.

A missing field means "not recorded" and is not held against the click. For example, a click with no `userAgent` field gets no user agent check. A click whose `userAgent` is an empty string does.

Per recipient and message, bot clicks are set aside first. Then the earliest human click is picked. So a scanner click at 09:00 never hides a real click at 12:00. The recipient verdict is `human` if any click was human, otherwise `unsure` if any click was unsure, otherwise `bot`.

## Limits

This is a heuristic. A score is not proof.

- Some scanners use a normal browser and wait before they click. They can look like people.
- Some people look like scanners. A person behind a VPN or using a cloud desktop may come from a datacenter IP. A fast reader may click within seconds.
- No email security vendor publishes the IP ranges or user agents of its link scanners. So real-clicks ships no IP ranges. The network signal only works with ranges you add yourself.
- The burst, HEAD request and header checks come from common experience, not from vendor documentation.
- The default numbers are a starting point. They were tuned against synthetic test data, not real traffic. Check them against your own data.

## Tune it

Pass options as the second argument to `analyze` or `scoreClick`, or as a JSON file with `--config`. Anything you leave out keeps its default.

```ts
analyze(clicks, {
  thresholds: { bot: 80, human: 20 },      // be stricter before calling a click a bot
  weights: { headers: 0.3 },               // trust the header check less
  timing: { instantMs: 5000 },             // only the first 5 seconds count as instant
  burst: { windowMs: 15000, minLinks: 4 },
  honeypot: { linkIds: ["hp"], windowMs: 120000 },
  networks: [{ cidr: "192.0.2.0/24", label: "my scanner list", kind: "scanner" }],
  requireEvidenceForHuman: false,
});
```

Weights go from 0 to 1. A weight of 0 turns a signal off. The bot threshold must be above the human threshold.

A honeypot link works best as a link that is in the email but hidden from people, for example an empty link or one styled so it does not show. Scanners follow it. People do not.

If you want to build a network list, the large cloud providers publish their IP ranges, for example Google (https://www.gstatic.com/ipranges/cloud.json), AWS (https://ip-ranges.amazonaws.com/ip-ranges.json) and Microsoft Azure (Service Tags download). These ranges also hold ordinary customers, so use `kind: "datacenter"`. Check each provider's terms before you store or share their data.

## Sources

Outside data and the documents behind each rule are listed in [docs/SOURCES.md](docs/SOURCES.md). Third-party licence texts are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Development

```sh
npm install
npm run build
npm test
```

## License

MIT. See [LICENSE](LICENSE).
