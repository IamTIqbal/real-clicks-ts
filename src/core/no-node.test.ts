import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const coreDir = new URL(".", import.meta.url).pathname;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(p);
    return e.name.endsWith(".ts") && !e.name.endsWith(".test.ts") ? [p] : [];
  });
}

test("core has no Node-only imports or globals", () => {
  const banned = [/from\s+["']node:/, /\brequire\(/, /\bprocess\./, /\bBuffer\b/];
  const offenders = sourceFiles(coreDir).filter((f) => {
    const text = readFileSync(f, "utf8");
    return banned.some((re) => re.test(text));
  });
  expect(offenders).toEqual([]);
});
