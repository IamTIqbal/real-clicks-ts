/** A parsed CIDR range. `base` has its host bits cleared. */
export interface Cidr {
  family: 4 | 6;
  base: bigint;
  prefix: number;
}

interface Address {
  family: 4 | 6;
  value: bigint;
}

const OCTET = /^(0|[1-9]\d{0,2})$/;
const HEXTET = /^[0-9a-fA-F]{1,4}$/;

function parseIPv4(s: string): bigint | undefined {
  const parts = s.split(".");
  if (parts.length !== 4) return undefined;
  let value = 0n;
  for (const p of parts) {
    if (!OCTET.test(p)) return undefined;
    const n = Number(p);
    if (n > 255) return undefined;
    value = (value << 8n) | BigInt(n);
  }
  return value;
}

/** Parse a list of colon-separated groups. The last may be an embedded IPv4 address. */
function parseGroups(s: string, allowIPv4Tail: boolean): bigint[] | undefined {
  if (s === "") return [];
  const parts = s.split(":");
  const groups: bigint[] = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (allowIPv4Tail && i === parts.length - 1 && p.includes(".")) {
      const v4 = parseIPv4(p);
      if (v4 === undefined) return undefined;
      groups.push(v4 >> 16n, v4 & 0xffffn);
    } else if (HEXTET.test(p)) {
      groups.push(BigInt(parseInt(p, 16)));
    } else {
      return undefined;
    }
  }
  return groups;
}

function parseIPv6(s: string): bigint | undefined {
  const halves = s.split("::");
  let groups: bigint[];
  if (halves.length === 1) {
    const all = parseGroups(s, true);
    if (!all || all.length !== 8) return undefined;
    groups = all;
  } else if (halves.length === 2) {
    const head = parseGroups(halves[0], false);
    const tail = parseGroups(halves[1], true);
    if (!head || !tail || head.length + tail.length > 7) return undefined;
    groups = [...head, ...new Array<bigint>(8 - head.length - tail.length).fill(0n), ...tail];
  } else {
    return undefined;
  }
  return groups.reduce((acc, g) => (acc << 16n) | g, 0n);
}

function parseAddress(s: string): Address | undefined {
  if (s.includes(":")) {
    const value = parseIPv6(s);
    return value === undefined ? undefined : { family: 6, value };
  }
  const value = parseIPv4(s);
  return value === undefined ? undefined : { family: 4, value };
}

const bits = (family: 4 | 6) => (family === 4 ? 32n : 128n);

/** Parse "192.0.2.0/24" or "2001:db8::/32". Throws an Error on bad input. */
export function parseCidr(cidr: string): Cidr {
  const slash = cidr.indexOf("/");
  const addr = slash === -1 ? undefined : parseAddress(cidr.slice(0, slash));
  const prefixText = slash === -1 ? "" : cidr.slice(slash + 1);
  if (!addr || !/^(0|[1-9]\d{0,2})$/.test(prefixText)) {
    throw new Error(`invalid CIDR "${cidr}": expected an address and a prefix, like 192.0.2.0/24`);
  }
  const prefix = Number(prefixText);
  if (prefix > Number(bits(addr.family))) {
    throw new Error(`invalid CIDR "${cidr}": prefix must be 0 to ${bits(addr.family)}`);
  }
  const shift = bits(addr.family) - BigInt(prefix);
  return { family: addr.family, base: (addr.value >> shift) << shift, prefix };
}

/** True if `ip` is inside `cidr`. Returns false for a malformed ip; never throws. */
export function ipInCidr(ip: string, cidr: Cidr): boolean {
  const zone = ip.indexOf("%");
  const addr = parseAddress(zone === -1 ? ip : ip.slice(0, zone));
  if (!addr) return false;
  let { family, value } = addr;
  // IPv4-mapped IPv6 (::ffff:a.b.c.d) is treated as IPv4.
  if (family === 6 && cidr.family === 4 && value >> 32n === 0xffffn) {
    family = 4;
    value &= 0xffffffffn;
  }
  if (family !== cidr.family) return false;
  const shift = bits(family) - BigInt(cidr.prefix);
  return value >> shift === cidr.base >> shift;
}
