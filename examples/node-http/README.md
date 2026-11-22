# Node HTTP example

1. In the repo root, run `npm install && npm run build`.
2. Run `npm link && npm link real-clicks` so the example can import `real-clicks`.
3. Run `node --experimental-strip-types examples/node-http/server.ts` (Node 22).
4. Open `http://localhost:8787/c/m1/r1/welcome`. You get a 302 to `https://example.com/welcome`.
5. Each click is added as one line to `clicks.jsonl`. Its score is printed to stdout.

Set `PORT` or `CLICKS_FILE` to change the port or the file. Unknown links get a 404.
