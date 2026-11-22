# Cloudflare Worker example

1. Make `real-clicks` available here. Once it is published, run `npm install real-clicks`. Before that, run `npm run build && npm link` in the repo root, then `npm link real-clicks` in this folder.
2. Run `npx wrangler dev` in this folder.
3. Open `http://localhost:8787/c/m1/r1/welcome`. You get a 302 to `https://example.com/welcome`.
4. Each click is logged as one JSON line with its score and verdict.

Links only go to the fixed `LINKS` table in `src/index.ts`. Unknown links get a 404.
