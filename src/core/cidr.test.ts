import { describe, expect, test } from "vitest";
import { ipInCidr, parseCidr } from "./cidr.js";

const inRange = (ip: string, cidr: string) => ipInCidr(ip, parseCidr(cidr));

describe("ipInCidr", () => {
  test("IPv4 inside and outside", () => {
    expect(inRange("192.0.2.10", "192.0.2.0/24")).toBe(true);
    expect(inRange("198.51.100.1", "192.0.2.0/24")).toBe(false);
  });
  test("IPv6 inside and outside", () => {
    expect(inRange("2001:db8::1", "2001:db8::/32")).toBe(true);
    expect(inRange("2001:db8:2::1", "2001:db8:1::/48")).toBe(false);
    expect(inRange("2001:0db8:0000:0000:0000:0000:0000:0001", "2001:db8::/128")).toBe(false);
    expect(inRange("2001:db8::", "2001:db8::/128")).toBe(true);
  });
  test("IPv4-mapped IPv6 matches IPv4 ranges", () => {
    expect(inRange("::ffff:192.0.2.10", "192.0.2.0/24")).toBe(true);
    expect(inRange("::FFFF:198.51.100.1", "192.0.2.0/24")).toBe(false);
  });
  test("embedded IPv4 in IPv6 range", () => {
    expect(inRange("2001:db8::192.0.2.1", "2001:db8::/32")).toBe(true);
  });
  test("/0 matches all addresses of its family", () => {
    for (const ip of ["192.0.2.0", "192.0.2.1", "198.51.100.77", "203.0.113.255"]) {
      expect(inRange(ip, "0.0.0.0/0")).toBe(true);
    }
    expect(inRange("2001:db8::1", "0.0.0.0/0")).toBe(false);
    expect(inRange("2001:db8::1", "::/0")).toBe(true);
    expect(inRange("::", "::/0")).toBe(true);
    expect(inRange("192.0.2.1", "::/0")).toBe(false);
  });
  test("host bits in the range are ignored", () => {
    expect(inRange("192.0.2.200", "192.0.2.77/24")).toBe(true);
  });
  test("zone id is ignored", () => {
    expect(inRange("2001:db8::1%eth0", "2001:db8::/32")).toBe(true);
  });
  test("malformed ip gives false and does not throw", () => {
    const c = parseCidr("192.0.2.0/24");
    const bad = ["", "nope", "192.0.2", "192.0.2.256", "192.0.2.1 ", "2001:db8:0:0:0:0:0:0:1", "2001:db8:::1", "::1::", "%eth0"];
    for (const ip of bad) expect(ipInCidr(ip, c)).toBe(false);
  });
});

describe("parseCidr", () => {
  test.each([
    "192.0.2.0/33",
    "nope",
    "2001:db8::/129",
    "192.0.2.256/24",
    "192.0.2.0",
    "192.0.2.0/",
    "192.0.2.0/24x",
    " 192.0.2.0/24",
    "192.0.2.0/-1",
    "192.0.2.0/2 4",
    "2001:db8::g/32",
    "192.0.2.1.5/8",
    "192.0.2.1x/24",
  ])("%s throws", (s) => expect(() => parseCidr(s)).toThrow(/CIDR/));
});
