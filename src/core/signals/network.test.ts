import { expect, test } from "vitest";
import { resolveConfig } from "../config.js";
import type { NetworkRange, NormalizedClick } from "../types.js";
import { network } from "./network.js";

function click(ip?: string): NormalizedClick {
  const raw = { recipientId: "r1", messageId: "m1", linkId: "l1", url: "https://example.com/a", clickedAt: 0, ip };
  return { ...raw, index: 0, click: raw };
}
function run(ip: string | undefined, networks: NetworkRange[]) {
  const c = click(ip);
  return network(c, { group: [c], config: resolveConfig({ networks }) });
}
const ranges: NetworkRange[] = [
  { cidr: "192.0.2.0/24", label: "Example Scanner", kind: "scanner" },
  { cidr: "2001:db8::/32", label: "Example Cloud", kind: "datacenter" },
  { cidr: "198.51.100.0/24", label: "Example Cloud v4", kind: "datacenter" },
];

test("scanner range gives strength 1 and names the label", () => {
  const hits = run("192.0.2.10", ranges);
  expect(hits).toHaveLength(1);
  expect(hits[0]).toMatchObject({ signal: "network", strength: 1 });
  expect(hits[0].reason).toContain("Example Scanner");
});
test("datacenter range gives 0.4", () => {
  expect(run("2001:db8::5", ranges)[0]).toMatchObject({ signal: "network", strength: 0.4 });
  expect(run("198.51.100.7", ranges)[0].reason).toContain("Example Cloud v4");
});
test("first matching range wins", () => {
  const hits = run("192.0.2.10", [{ cidr: "192.0.2.0/25", label: "First", kind: "datacenter" }, ...ranges]);
  expect(hits).toEqual([expect.objectContaining({ strength: 0.4 })]);
  expect(hits[0].reason).toContain("First");
});
test("IP outside all ranges gives no hit", () => expect(run("203.0.113.9", ranges)).toEqual([]));
test("malformed IP gives no hit and no throw", () => expect(run("not-an-ip", ranges)).toEqual([]));
test("no IP gives no hit", () => expect(run(undefined, ranges)).toEqual([]));
test("empty networks never gives a hit", () => {
  for (const ip of ["192.0.2.10", "2001:db8::1", "198.51.100.1"]) expect(run(ip, [])).toEqual([]);
});
