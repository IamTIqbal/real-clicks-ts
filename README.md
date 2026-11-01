# real-clicks

Tell real human clicks apart from email security scanner clicks in your link tracking.

Security gateways like Proofpoint, Mimecast and Microsoft Defender open every link in an email before the reader sees it, so click reports count bots as people. This library scores each click (timing after delivery, bursts of clicks on many links, user agent, network) and tells you which recipients really clicked. It is meant to plug into any link shortener or mailing tool.

## Status

Early work. Nothing here is ready to use yet.

## Development

Open the repo in GitHub Codespaces, or locally with Node 22:

```sh
npm install
npm run build
npm test
```

## License

MIT
